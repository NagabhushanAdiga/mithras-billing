import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { FaWhatsapp } from 'react-icons/fa'
import Button from '../common/Button'
import Card from '../common/Card'
import { useToast } from '../../context/ToastContext'
import { generateInvoicePdfBase64 } from '../../utils/generateInvoicePdf'

async function whatsappApi(path, body) {
  let res
  try {
    res = await fetch(`/api/whatsapp${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new Error('Cannot reach the billing backend')
  }
  const payload = await res.json().catch(() => ({ ok: false, error: 'WhatsApp is not available on this server' }))
  if (!res.ok || payload.ok === false) throw new Error(payload.error || 'WhatsApp request failed')
  return payload.data
}

function storeLabel(settings) {
  const raw = String(settings?.storeName || '').trim()
  return !raw || /^supermart billing$/i.test(raw) ? 'MRP Outlet' : raw
}

function digitCount(value) {
  return String(value || '').replace(/\D/g, '').length
}

export default function WhatsAppBillDialog({ open, order, settings, onClose }) {
  const { showToast } = useToast()
  const [phone, setPhone] = useState('')
  const [error, setError] = useState('')
  const [wa, setWa] = useState(null)
  const [sending, setSending] = useState(false)

  const refresh = useCallback(async () => {
    try {
      setWa(await whatsappApi('/status'))
    } catch (err) {
      setWa({ status: 'unavailable', error: err.message })
    }
  }, [])

  useEffect(() => {
    if (!open) return
    setPhone(String(order?.customerMobile || '').trim())
    setError('')
    setWa(null)
    refresh()
  }, [open, order, refresh])

  useEffect(() => {
    if (!open || !wa || ['ready', 'unavailable', 'unsupported'].includes(wa.status)) return
    const timer = setInterval(refresh, 2000)
    return () => clearInterval(timer)
  }, [open, wa, refresh])

  useEffect(() => {
    if (!open) return
    const onKey = (event) => {
      if (event.key === 'Escape' && !sending) onClose?.()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, sending, onClose])

  if (!open || !order || typeof document === 'undefined') return null

  const link = async () => {
    setError('')
    try {
      setWa(await whatsappApi('/connect', {}))
    } catch (err) {
      setError(err.message)
    }
  }

  const send = async (event) => {
    event.preventDefault()
    const digits = digitCount(phone)
    if (digits < 10 || digits > 15) {
      setError('Enter a valid mobile number')
      return
    }
    setSending(true)
    setError('')
    try {
      const pdfBase64 = await generateInvoicePdfBase64(settings, order)
      const currency = settings?.currency || '₹'
      await whatsappApi('/send-pdf', {
        phone,
        pdfBase64,
        fileName: `${order.id}.pdf`,
        caption: `${storeLabel(settings)} – Bill ${order.id}\nTotal: ${currency}${Number(order.total).toFixed(2)}\nThank you for shopping with us!`,
      })
      showToast('Bill sent on WhatsApp')
      onClose?.()
    } catch (err) {
      setError(err.message)
      refresh()
    } finally {
      setSending(false)
    }
  }

  const status = wa?.status

  return createPortal(
    <div
      className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[110] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="whatsapp-bill-title"
      onClick={() => !sending && onClose?.()}
    >
      <div className="max-w-sm w-full" onClick={(e) => e.stopPropagation()}>
        <Card className="p-6 shadow-2xl">
          <div className="flex items-center gap-3 mb-4">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500 text-white">
              <FaWhatsapp className="w-6 h-6" />
            </span>
            <div>
              <h3 id="whatsapp-bill-title" className="text-lg font-bold text-slate-900">Send bill on WhatsApp</h3>
              <p className="text-xs text-slate-500">
                {order.id}
                {status === 'ready' && wa.phone ? ` · from +${wa.phone}` : ''}
              </p>
            </div>
          </div>

          {!wa && <p className="py-6 text-center text-sm text-slate-500">Checking WhatsApp…</p>}

          {status === 'unavailable' && (
            <p className="rounded-md bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">{wa.error}</p>
          )}

          {status === 'unsupported' && (
            <p className="rounded-md bg-amber-50 border border-amber-200 px-3 py-2 text-sm text-amber-800 leading-relaxed">{wa.error}</p>
          )}

          {status === 'disconnected' && (
            <div className="space-y-4">
              <p className="text-sm text-slate-600 leading-relaxed">
                Link the shop's WhatsApp once. After that, bills are sent as PDF straight to the customer.
              </p>
              {wa.error && <p className="text-sm text-red-600">{wa.error}</p>}
              <Button type="button" onClick={link} className="w-full !bg-emerald-600 hover:!bg-emerald-700 focus:ring-emerald-400">
                <FaWhatsapp className="w-4 h-4" />
                Link WhatsApp
              </Button>
            </div>
          )}

          {(status === 'starting' || status === 'connecting') && (
            <div className="py-6 flex flex-col items-center gap-3 text-sm text-slate-500">
              <span className="w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" aria-hidden="true" />
              {status === 'starting' ? 'Starting WhatsApp…' : 'Linking your phone…'}
            </div>
          )}

          {status === 'qr' && (
            <div className="space-y-3 text-center">
              <img src={wa.qr} alt="WhatsApp link QR code" className="mx-auto w-56 h-56 rounded-md border border-slate-200" />
              <p className="text-sm text-slate-600 leading-relaxed">
                On the shop phone open WhatsApp → <b>Settings</b> → <b>Linked devices</b> → <b>Link a device</b>, then scan this code.
              </p>
            </div>
          )}

          {status === 'ready' && (
            <form onSubmit={send} className="space-y-4">
              <label className="block">
                <span className="block text-sm font-semibold text-slate-700 mb-1.5">Customer mobile number</span>
                <input
                  type="tel"
                  inputMode="tel"
                  autoFocus
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value)
                    setError('')
                  }}
                  placeholder="98765 43210"
                  className={`field-input ${error ? 'field-input-error' : ''}`}
                  disabled={sending}
                />
                {error ? (
                  <span className="block mt-1.5 text-sm text-red-600">{error}</span>
                ) : (
                  <span className="block mt-1.5 text-xs text-slate-500">10-digit numbers are sent to +91. The bill PDF is sent automatically.</span>
                )}
              </label>
              <div className="flex gap-2 justify-end">
                <Button type="button" variant="outline" onClick={onClose} disabled={sending}>
                  Cancel
                </Button>
                <Button type="submit" loading={sending} className="!bg-emerald-600 hover:!bg-emerald-700 focus:ring-emerald-400">
                  {!sending && <FaWhatsapp className="w-4 h-4" />}
                  {sending ? 'Sending…' : 'Send PDF'}
                </Button>
              </div>
            </form>
          )}

          {status !== 'ready' && (
            <div className="mt-5 flex justify-end">
              <Button type="button" variant="outline" onClick={onClose}>
                Close
              </Button>
            </div>
          )}
          {status !== 'ready' && error && <p className="mt-3 text-sm text-red-600">{error}</p>}
        </Card>
      </div>
    </div>,
    document.body
  )
}
