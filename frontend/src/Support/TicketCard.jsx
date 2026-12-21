import { HiOutlineChevronDown, HiOutlineChevronUp, HiOutlineTrash, HiOutlineUser } from 'react-icons/hi'
import { usePendingChanges } from '../hooks/usePendingChanges'
import {
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  STATUS_STYLES,
  PRIORITY_STYLES,
} from './constants'

function formatDate(iso) {
  const d = new Date(iso)
  return d.toLocaleDateString() + ' · ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

function labelFor(options, value) {
  return options.find((o) => o.value === value)?.label || value
}

export default function TicketCard({ ticket, canDelete, onDelete, onReply, replyName }) {
  const { pendingChanges, patchPendingChanges } = usePendingChanges({ open: false, reply: '', sending: false })
  const { open, reply, sending } = pendingChanges

  const sendReply = async () => {
    const body = String(reply || '').trim()
    if (!body || !onReply) return
    patchPendingChanges({ sending: true })
    try {
      await onReply(ticket.id, body)
      patchPendingChanges({ reply: '', sending: false })
    } catch {
      patchPendingChanges({ sending: false })
    }
  }

  return (
    <article
      className={`bg-white rounded-md border border-slate-200 border-l-4 ${PRIORITY_STYLES[ticket.priority] || PRIORITY_STYLES.low} shadow-sm overflow-hidden`}
    >
      <div className="p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-start gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="text-xs font-mono font-bold text-slate-500">{ticket.ticketNo}</span>
              <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${STATUS_STYLES[ticket.status] || STATUS_STYLES.open}`}>
                {labelFor(TICKET_STATUSES, ticket.status)}
              </span>
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                {labelFor(TICKET_PRIORITIES, ticket.priority)}
              </span>
              {(ticket.messages || []).some((message) => message.author === 'admin') && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-800">
                  Support replied
                </span>
              )}
            </div>
            <h3 className="text-slate-900 font-bold text-base leading-snug">{ticket.subject}</h3>
            <p className="text-slate-500 text-xs mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>{labelFor(TICKET_CATEGORIES, ticket.category)}</span>
              <span>{formatDate(ticket.createdAt)}</span>
              {ticket.raisedBy?.name && (
                <span className="inline-flex items-center gap-1">
                  <HiOutlineUser className="w-3.5 h-3.5" />
                  {ticket.raisedBy.name}
                </span>
              )}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {canDelete && (
              <button
                type="button"
                onClick={() => onDelete?.(ticket)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 transition-colors"
                aria-label={`Delete ticket ${ticket.ticketNo}`}
              >
                <HiOutlineTrash className="w-4 h-4" />
                Delete
              </button>
            )}
            <button
              type="button"
              onClick={() => patchPendingChanges({ open: !open })}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors"
            >
              {open ? <HiOutlineChevronUp className="w-4 h-4" /> : <HiOutlineChevronDown className="w-4 h-4" />}
              {open ? 'Hide' : 'View'}
            </button>
          </div>
        </div>

        {open && (
          <div className="mt-4 pt-4 border-t border-slate-100">
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Description</p>
            {ticket.description && <p className="text-slate-700 text-sm leading-relaxed whitespace-pre-wrap">{ticket.description}</p>}
            {(ticket.messages || []).length > 0 && (
              <div className="mt-4 space-y-2">
                <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Conversation</p>
                {ticket.messages.map((message) => (
                  <div
                    key={message.id}
                    className={`rounded-md px-3 py-2 text-sm ${message.author === 'admin' ? 'bg-indigo-50 text-slate-800' : 'bg-slate-50 text-slate-700'}`}
                  >
                    <p className="text-xs font-bold text-slate-500">
                      {message.author === 'admin' ? 'Support' : message.authorName || 'You'} · {formatDate(message.createdAt)}
                    </p>
                    <p className="mt-1 whitespace-pre-wrap">{message.body}</p>
                  </div>
                ))}
              </div>
            )}
            {ticket.status !== 'resolved' && onReply && (
              <div className="mt-4 space-y-2">
                <textarea
                  value={reply || ''}
                  onChange={(e) => patchPendingChanges({ reply: e.target.value })}
                  placeholder={`Reply as ${replyName || 'you'}`}
                  rows={3}
                  className="field-input resize-y"
                />
                <button
                  type="button"
                  onClick={sendReply}
                  disabled={sending || !String(reply || '').trim()}
                  className="px-3 py-1.5 rounded-md text-xs font-bold bg-blue-600 text-white disabled:opacity-50"
                >
                  {sending ? 'Sending…' : 'Send reply'}
                </button>
              </div>
            )}
            {ticket.status === 'resolved' && (
              <p className="mt-3 text-sm font-semibold text-emerald-700">This ticket was closed by support.</p>
            )}
          </div>
        )}
      </div>
    </article>
  )
}
