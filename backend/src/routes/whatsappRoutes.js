import { Router } from 'express'
import {
  connectWhatsApp,
  getWhatsAppStatus,
  logoutWhatsApp,
  sendWhatsAppPdf,
} from '../services/whatsappClient.js'

const router = Router()

const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])

// Sending uses the shop's own WhatsApp, so only this PC may call it.
router.use((req, res, next) => {
  if (LOOPBACK.has(req.socket.remoteAddress)) return next()
  return res.status(403).json({ ok: false, error: 'WhatsApp can only be used from the shop computer' })
})

router.get('/status', (req, res) => {
  res.json({ ok: true, data: getWhatsAppStatus() })
})

router.post('/connect', async (req, res, next) => {
  try {
    res.json({ ok: true, data: await connectWhatsApp() })
  } catch (err) {
    next(err)
  }
})

router.post('/logout', async (req, res, next) => {
  try {
    await logoutWhatsApp()
    res.json({ ok: true, data: getWhatsAppStatus() })
  } catch (err) {
    next(err)
  }
})

router.post('/send-pdf', async (req, res) => {
  const { phone, pdfBase64, fileName, caption } = req.body || {}
  if (!pdfBase64) return res.status(400).json({ ok: false, error: 'Bill PDF is missing' })
  try {
    const data = await sendWhatsAppPdf({ phone, pdfBase64, fileName, caption })
    res.json({ ok: true, data })
  } catch (err) {
    res.status(err.status || 500).json({ ok: false, error: err.message, code: err.code })
  }
})

export default router
