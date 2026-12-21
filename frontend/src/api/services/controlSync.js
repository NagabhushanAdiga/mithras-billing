const CONTROL_URL = import.meta.env.VITE_CONTROL_API_URL || ''
const LICENSE_KEY = import.meta.env.VITE_LICENSE_KEY || ''

async function shopApi(path, { method = 'GET', body } = {}) {
  let res
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    const err = new Error('Cannot reach the billing backend')
    err.status = 0
    throw err
  }
  const payload = await res.json().catch(() => ({ ok: false, error: 'Request failed' }))
  if (!res.ok || payload.ok === false) {
    const err = new Error(payload.error || 'Request failed')
    err.status = res.status
    err.code = payload.code
    throw err
  }
  return payload.data
}

async function direct(path, { method = 'GET', body } = {}) {
  let res
  try {
    res = await fetch(`${CONTROL_URL}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'x-license-key': LICENSE_KEY,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    const err = new Error('Cannot reach the admin control server')
    err.status = 0
    throw err
  }
  const payload = await res.json().catch(() => ({ ok: false, error: 'Request failed' }))
  if (!res.ok || payload.ok === false) {
    const err = new Error(payload.error || 'Request failed')
    err.status = res.status
    err.code = payload.code
    throw err
  }
  return payload.data
}

export async function fetchPolicy() {
  try {
    return await shopApi('/license/policy')
  } catch (err) {
    if (CONTROL_URL && LICENSE_KEY) return direct('/ingest/policy')
    if (err.status === 0) return { enforced: false, suspended: false, pages: null }
    throw err
  }
}

async function shopOrDirect(path, options, directPath) {
  try {
    return await shopApi(path, options)
  } catch (err) {
    if (err.code === 'CONTROL_DISABLED' || err.status === 503) return null
    if ((err.status === 0 || err.status === 404) && CONTROL_URL && LICENSE_KEY) {
      return direct(directPath || path.replace('/support', '/ingest').replace('/license/policy', '/ingest/policy'), options)
    }
    throw err
  }
}

export async function listTickets() {
  return shopOrDirect('/support/tickets', {}, '/ingest/tickets')
}

export async function createTicket(body) {
  const data = await shopOrDirect('/support/tickets', { method: 'POST', body }, '/ingest/tickets')
  if (!data) throw new Error('Support is not connected to the admin server')
  return data
}

export async function updateTicket(id, body) {
  const data = await shopOrDirect(`/support/tickets/${id}`, { method: 'PATCH', body }, `/ingest/tickets/${id}`)
  if (!data) throw new Error('Support is not connected to the admin server')
  return data
}

export async function replyTicket(id, body) {
  const data = await shopOrDirect(`/support/tickets/${id}/replies`, { method: 'POST', body }, `/ingest/tickets/${id}/replies`)
  if (!data) throw new Error('Support is not connected to the admin server')
  return data
}

export async function deleteTicket(id) {
  const data = await shopOrDirect(`/support/tickets/${id}`, { method: 'DELETE' }, `/ingest/tickets/${id}`)
  if (!data) throw new Error('Support is not connected to the admin server')
  return data
}

export async function clearRemoteTickets() {
  return shopOrDirect('/support/tickets', { method: 'DELETE' }, '/ingest/tickets')
}

export async function reportIssue(body) {
  try {
    await shopOrDirect('/support/errors', { method: 'POST', body }, '/ingest/errors')
  } catch {
    // Reporting must not break the shop app.
  }
}
