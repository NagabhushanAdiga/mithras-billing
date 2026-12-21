import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { fetchPolicy } from '../api/services/controlSync.js'

const LicenseContext = createContext(null)

const PATH_PAGE = {
  '/': 'dashboard',
  '/pos': 'pos',
  '/recent-bills': 'recent-bills',
  '/products': 'products',
  '/bulk-upload': 'bulk-upload',
  '/categories': 'categories',
  '/groups': 'categories',
  '/subcategories': 'subcategories',
  '/barcodes': 'barcodes',
  '/reports': 'reports',
  '/team': 'team',
  '/settings': 'settings',
  '/audit': 'audit',
  '/support': 'support',
}

const OPEN_POLICY = { enforced: false, suspended: false, pages: null, lockMessage: '' }

export function LicenseProvider({ children }) {
  const [policy, setPolicy] = useState(OPEN_POLICY)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let stopped = false
    const load = async () => {
      try {
        const next = await fetchPolicy()
        if (!stopped) setPolicy({ ...OPEN_POLICY, ...next })
      } catch {
        if (!stopped && !policy.enforced) setPolicy(OPEN_POLICY)
      } finally {
        if (!stopped) setReady(true)
      }
    }
    load()
    const timer = setInterval(load, 15000)
    return () => {
      stopped = true
      clearInterval(timer)
    }
  }, [])

  const value = useMemo(() => {
    const isPageAllowed = (path) => {
      if (!policy.pages) return true
      const pageId = PATH_PAGE[path] || PATH_PAGE[path === '/groups' ? '/categories' : path]
      if (!pageId) return true
      return policy.pages[pageId] !== false
    }
    return { policy, ready, isPageAllowed }
  }, [policy, ready])

  return <LicenseContext.Provider value={value}>{children}</LicenseContext.Provider>
}

export function useLicense() {
  const ctx = useContext(LicenseContext)
  if (!ctx) throw new Error('useLicense must be used within LicenseProvider')
  return ctx
}
