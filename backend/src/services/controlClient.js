import { env, reloadControlEnv } from '../config/env.js'
import { Settings } from '../models/schemas/Settings.js'
import { UserModel } from '../models/UserModel.js'

let cache = { at: 0, policy: null }

export function controlConfigured() {
  return Boolean(env.controlApiUrl && env.licenseKey)
}

export async function controlFetch(path, options = {}) {
  try {
    return await sendControl(path, options)
  } catch (err) {
    if (err.status !== 401) throw err
    const before = env.licenseKey
    reloadControlEnv()
    if (env.licenseKey === before) throw err
    return sendControl(path, options)
  }
}

async function sendControl(path, { method = 'GET', body } = {}) {
  if (!controlConfigured()) {
    const err = new Error('Control server is not configured')
    err.status = 503
    err.code = 'CONTROL_DISABLED'
    throw err
  }

  let res
  try {
    res = await fetch(`${env.controlApiUrl}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'x-license-key': env.licenseKey,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    const err = new Error('Cannot reach the admin control server')
    err.status = 503
    err.code = 'CONTROL_UNREACHABLE'
    throw err
  }

  const payload = await res.json().catch(() => ({ ok: false, error: 'Bad control response' }))
  if (!res.ok || payload.ok === false) {
    const err = new Error(payload.error || 'Control request failed')
    err.status = res.status
    throw err
  }
  return payload.data
}

export async function getPolicy(force = false) {
  if (!controlConfigured()) {
    return { enforced: false, suspended: false, pages: null }
  }
  if (!force && cache.policy && Date.now() - cache.at < 15000) return cache.policy
  try {
    const policy = await controlFetch('/ingest/policy')
    cache = { at: Date.now(), policy }
    return policy
  } catch {
    if (cache.policy) return cache.policy
    return { enforced: false, suspended: false, pages: null, unreachable: true }
  }
}

export function startControlHeartbeat() {
  if (!controlConfigured()) return

  const beat = async () => {
    let storeName = ''
    try {
      const settings = await Settings.findOne({ singletonKey: 'default' }).lean()
      storeName = settings?.storeName || ''
    } catch {
      storeName = ''
    }
    try {
      const policy = await controlFetch('/ingest/heartbeat', {
        method: 'POST',
        body: { storeName, version: '1.0.0' },
      })
      cache = { at: Date.now(), policy }
      const reset = policy?.passwordReset
      if (reset?.username && reset?.password) {
        const account = await UserModel.findByUsername(reset.username)
        if (!account) throw new Error(`No shop user named ${reset.username}`)
        await UserModel.updatePassword(account.id, reset.password)
        await controlFetch('/ingest/password-reset/ack', {
          method: 'POST',
          body: { username: reset.username },
        })
        console.log(`Shop password updated for ${reset.username}`)
      }
    } catch (err) {
      console.error('Control heartbeat failed:', err.message)
    }
  }

  beat()
  setInterval(beat, 60_000)
}
