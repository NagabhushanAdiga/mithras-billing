import { getPolicy } from '../services/controlClient.js'
import { fail } from '../utils/response.js'

const RULES = [
  { prefix: '/products', anyOf: ['products', 'bulk-upload', 'barcodes'] },
  { prefix: '/groups', anyOf: ['categories', 'subcategories'] },
  { prefix: '/batches', anyOf: ['products', 'bulk-upload'] },
  { prefix: '/orders', anyOf: ['pos', 'recent-bills', 'reports'] },
  { prefix: '/settings', anyOf: ['settings'] },
  { prefix: '/users', anyOf: ['team'] },
  { prefix: '/audit', anyOf: ['audit'] },
  { prefix: '/store', anyOf: ['dashboard', 'settings', 'reports'] },
]

export async function licenseGuard(req, res, next) {
  try {
    const policy = await getPolicy()
    if (!policy.enforced) return next()
    if (policy.suspended) {
      return fail(res, policy.lockMessage || 'This app is paused', 403)
    }
    const rule = RULES.find(
      (item) => req.path === item.prefix || req.path.startsWith(`${item.prefix}/`)
    )
    if (!rule) return next()
    const allowed = rule.anyOf.some((id) => policy.pages?.[id] !== false)
    if (!allowed) return fail(res, 'This page is disabled by the provider', 403)
    next()
  } catch (err) {
    next(err)
  }
}
