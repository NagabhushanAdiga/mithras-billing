import { createContext, useContext, useState, useCallback, useEffect } from 'react'
import {
  clearRemoteTickets,
  createTicket,
  listTickets,
  replyTicket,
  updateTicket,
} from '../api/services/controlSync.js'

const STORAGE_KEY = 'billing_support_tickets'

const SupportContext = createContext(null)

function loadTickets() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    return saved ? JSON.parse(saved) : []
  } catch {
    return []
  }
}

export function SupportProvider({ children }) {
  const [tickets, setTickets] = useState(loadTickets)
  const [remote, setRemote] = useState(false)
  const [syncError, setSyncError] = useState('')

  const refresh = useCallback(async () => {
    try {
      const data = await listTickets()
      if (!data) {
        setRemote(false)
        return 'local'
      }
      setRemote(true)
      setTickets(data.tickets || [])
      setSyncError('')
      return 'remote'
    } catch (err) {
      setSyncError(err.message || 'Could not sync support tickets')
      return 'error'
    }
  }, [])

  useEffect(() => {
    let stopped = false
    let timer
    const tick = async () => {
      const mode = await refresh()
      if (stopped || mode === 'local') return
      timer = setTimeout(tick, 8000)
    }
    tick()
    return () => {
      stopped = true
      clearTimeout(timer)
    }
  }, [refresh])

  useEffect(() => {
    if (!remote) localStorage.setItem(STORAGE_KEY, JSON.stringify(tickets))
  }, [tickets, remote])

  const addTicket = useCallback(async (ticket) => {
    const data = await listTickets()
    if (data) {
      const created = await createTicket(ticket)
      const entry = created.ticket
      setRemote(true)
      setTickets((prev) => [entry, ...prev.filter((item) => item.id !== entry.id)])
      return entry
    }

    let entry
    setTickets((prev) => {
      entry = {
        id: `tkt-${Date.now()}`,
        ticketNo: `TK-${String(prev.length + 1).padStart(4, '0')}`,
        status: 'open',
        createdAt: new Date().toISOString(),
        messages: [],
        ...ticket,
      }
      return [entry, ...prev]
    })
    return entry
  }, [])

  const updateTicketStatus = useCallback(async (id, status) => {
    if (remote) {
      const data = await updateTicket(id, { status })
      setTickets((prev) => prev.map((item) => (item.id === id ? data.ticket : item)))
      return
    }
    setTickets((prev) =>
      prev.map((t) => (t.id === id ? { ...t, status, updatedAt: new Date().toISOString() } : t))
    )
  }, [remote])

  const addReply = useCallback(async (id, body, authorName) => {
    if (remote) {
      const data = await replyTicket(id, { body, authorName })
      setTickets((prev) => prev.map((item) => (item.id === id ? data.ticket : item)))
      return
    }
    setTickets((prev) =>
      prev.map((t) =>
        t.id === id
          ? {
              ...t,
              updatedAt: new Date().toISOString(),
              messages: [
                ...(t.messages || []),
                {
                  id: `msg-${Date.now()}`,
                  author: 'client',
                  authorName: authorName || 'You',
                  body,
                  createdAt: new Date().toISOString(),
                },
              ],
            }
          : t
      )
    )
  }, [remote])

  const clearAllTickets = useCallback(async () => {
    if (remote) {
      await clearRemoteTickets()
      setTickets([])
      return
    }
    setTickets([])
  }, [remote])

  return (
    <SupportContext.Provider
      value={{ tickets, remote, syncError, addTicket, updateTicketStatus, addReply, clearAllTickets, refresh }}
    >
      {children}
    </SupportContext.Provider>
  )
}

export function useSupport() {
  const ctx = useContext(SupportContext)
  if (!ctx) throw new Error('useSupport must be used within SupportProvider')
  return ctx
}
