import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { FaWhatsapp } from 'react-icons/fa'
import Button from '../common/Button'
import Card from '../common/Card'

function toWhatsAppNumber(input) {
  const digits = String(input || '').replace(/\D/g, '')
  if (digits.length === 10) return `91${digits}`
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`
  return digits
}

function buildBillMessage(order, settings) {
  const currency = settings?.currency || '₹'
  const rawStore = String(settings?.storeName || '').trim()
  const store = !rawStore || /^supermart billing$/i.test(rawStore) ? 'MRP Outlet' : rawStore
  const date = new Date(order.date).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })
  const lines = (order.items || []).map((item) => {
    const qty = Number(item.qty) || 0
    const amount = (Number(item.price) || 0) * qty
    return `• ${item.name} × ${qty} = ${currency}${amount.toFixed(2)}`
  })
  return [
    `*${store}*`,
    `Bill: ${order.id}`,
    `Date: ${date}`,
    order.customerName ? `Customer: ${order.customerName}` : null,
    '',
    ...lines,
    '',
    `*Total: ${currency}${Number(order.total).toFixed(2)}*`,
    '',
    'Thank you for shopping with us!',
  ]
    .filter((line) => line !== null)
    .join('\n')
}

export default function WhatsAppBillDialog({ open, order, settings, onClose }) {
  const [phone, setPhone] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    setPhone(String(order?.customerMobile || '').trim())
    setError('')
    const onKey = (event) => {
      if (event.key === 'Escape') onClose?.()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, order, onClose])

  if (!open || !order || typeof document === 'undefined') return null

  const send = (event) => {
    event.preventDefault()
    const number = toWhatsAppNumber(phone)
    if (number.length < 11 || number.length > 15) {
      setError('Enter a valid mobile number')
      return
    }
    const text = encodeURIComponent(buildBillMessage(order, settings))
    window.open(`https://wa.me/${number}?text=${text}`, '_blank', 'noopener')
    onClose?.()
  }

  return createPortal(
    <div
      className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[110] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="whatsapp-bill-title"
      onClick={onClose}
    >
      <div className="max-w-sm w-full" onClick={(e) => e.stopPropagation()}>
        <Card className="p-6 shadow-2xl">
          <div className="flex items-center gap-3 mb-4">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500 text-white">
              <FaWhatsapp className="w-6 h-6" />
            </span>
            <div>
              <h3 id="whatsapp-bill-title" className="text-lg font-bold text-slate-900">Send bill on WhatsApp</h3>
              <p className="text-xs text-slate-500">{order.id}</p>
            </div>
          </div>
          <form onSubmit={send} className="space-y-4">
            <label className="block">
              <span className="block text-sm font-semibold text-slate-700 mb-1.5">Mobile number</span>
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
              />
              {error ? (
                <span className="block mt-1.5 text-sm text-red-600">{error}</span>
              ) : (
                <span className="block mt-1.5 text-xs text-slate-500">10-digit numbers are sent to +91. Add a country code for others.</span>
              )}
            </label>
            <div className="flex gap-2 justify-end">
              <Button type="button" variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" className="!bg-emerald-600 hover:!bg-emerald-700 text-white focus:ring-emerald-400">
                <FaWhatsapp className="w-4 h-4" />
                Send
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </div>,
    document.body
  )
}
