import { existsSync } from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

let lib = null
async function loadLib() {
  if (!lib) {
    const [{ default: wweb }, { default: QRCode }] = await Promise.all([import('whatsapp-web.js'), import('qrcode')])
    lib = { ...wweb, QRCode }
  }
  return lib
}

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')

const BROWSER_PATHS = [
  process.env.WHATSAPP_BROWSER_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Google', 'Chrome', 'Application', 'chrome.exe'),
  process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
  '/usr/bin/google-chrome',
  '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean)

const HOSTED_MESSAGE =
  'WhatsApp sending works in the billing app installed on the shop computer, not in the online version.'
const isHosted = process.env.VERCEL === '1'

let client = null
let state = isHosted
  ? { status: 'unsupported', qr: null, phone: null, error: HOSTED_MESSAGE }
  : { status: 'disconnected', qr: null, phone: null, error: null }

function findBrowser() {
  return BROWSER_PATHS.find((candidate) => existsSync(candidate)) || null
}

export function getWhatsAppStatus() {
  return { ...state }
}

export async function connectWhatsApp() {
  if (isHosted) return getWhatsAppStatus()
  if (client && state.status !== 'disconnected') return getWhatsAppStatus()

  const executablePath = findBrowser()
  if (!executablePath) {
    state = { status: 'disconnected', qr: null, phone: null, error: 'Chrome or Edge is required to send on WhatsApp' }
    return getWhatsAppStatus()
  }

  state = { status: 'starting', qr: null, phone: null, error: null }
  const { Client, LocalAuth, QRCode } = await loadLib()
  client = new Client({
    authStrategy: new LocalAuth({ dataPath: path.join(backendRoot, '.wwebjs_auth') }),
    webVersionCache: { type: 'local', path: path.join(backendRoot, '.wwebjs_cache') },
    puppeteer: {
      executablePath,
      headless: true,
      args: ['--no-sandbox', '--disable-dev-shm-usage'],
    },
  })

  client.on('qr', async (qr) => {
    state = { ...state, status: 'qr', qr: await QRCode.toDataURL(qr, { margin: 1, width: 280 }), error: null }
  })
  client.on('authenticated', () => {
    state = { ...state, status: 'connecting', qr: null }
  })
  client.on('ready', () => {
    state = { status: 'ready', qr: null, phone: client?.info?.wid?.user || null, error: null }
    console.log('WhatsApp linked and ready')
  })
  client.on('auth_failure', (message) => {
    state = { status: 'disconnected', qr: null, phone: null, error: `WhatsApp login failed: ${message}` }
  })
  client.on('disconnected', () => {
    state = { status: 'disconnected', qr: null, phone: null, error: null }
    const old = client
    client = null
    old?.destroy().catch(() => {})
  })

  client.initialize().catch((err) => {
    state = { status: 'disconnected', qr: null, phone: null, error: err.message }
    client = null
  })
  return getWhatsAppStatus()
}

export function resumeWhatsAppSession() {
  if (isHosted || !existsSync(path.join(backendRoot, '.wwebjs_auth'))) return
  connectWhatsApp().catch((err) => console.error('WhatsApp resume failed:', err.message))
}

export async function logoutWhatsApp() {
  const old = client
  client = null
  state = { status: 'disconnected', qr: null, phone: null, error: null }
  if (!old) return
  await old.logout().catch(() => {})
  await old.destroy().catch(() => {})
}

function toChatId(phone) {
  let digits = String(phone || '').replace(/\D/g, '')
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1)
  if (digits.length === 10) digits = `91${digits}`
  if (digits.length < 11 || digits.length > 15) {
    const err = new Error('Enter a valid mobile number')
    err.status = 400
    throw err
  }
  return digits
}

export async function sendWhatsAppPdf({ phone, pdfBase64, fileName, caption }) {
  if (!client || state.status !== 'ready') {
    const err = new Error('WhatsApp is not linked yet')
    err.status = 409
    err.code = 'WHATSAPP_NOT_READY'
    throw err
  }
  const digits = toChatId(phone)
  const numberId = await client.getNumberId(digits)
  if (!numberId) {
    const err = new Error('This number is not on WhatsApp')
    err.status = 400
    throw err
  }
  const { MessageMedia } = await loadLib()
  const media = new MessageMedia('application/pdf', pdfBase64, fileName || 'bill.pdf')
  await client.sendMessage(numberId._serialized, media, { caption: caption || '' })
  return { to: digits }
}
