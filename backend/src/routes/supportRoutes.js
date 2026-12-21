import { Router } from 'express'
import { controlConfigured, controlFetch } from '../services/controlClient.js'
import { ok, fail } from '../utils/response.js'
import { asyncHandler } from '../middleware/errorHandler.js'

const router = Router()

function requireControl(req, res, next) {
  if (!controlConfigured()) {
    return res.status(503).json({
      ok: false,
      error: 'Control server is not configured',
      code: 'CONTROL_DISABLED',
    })
  }
  next()
}

function forwardError(err, res) {
  return fail(res, err.message || 'Support request failed', err.status || 502)
}

router.use(requireControl)

router.get(
  '/tickets',
  asyncHandler(async (req, res) => {
    try {
      const data = await controlFetch('/ingest/tickets')
      return ok(res, data)
    } catch (err) {
      return forwardError(err, res)
    }
  })
)

router.post(
  '/tickets',
  asyncHandler(async (req, res) => {
    try {
      const data = await controlFetch('/ingest/tickets', { method: 'POST', body: req.body || {} })
      return ok(res, data, 201)
    } catch (err) {
      return forwardError(err, res)
    }
  })
)

router.patch(
  '/tickets/:id',
  asyncHandler(async (req, res) => {
    try {
      const data = await controlFetch(`/ingest/tickets/${req.params.id}`, {
        method: 'PATCH',
        body: req.body || {},
      })
      return ok(res, data)
    } catch (err) {
      return forwardError(err, res)
    }
  })
)

router.post(
  '/tickets/:id/replies',
  asyncHandler(async (req, res) => {
    try {
      const data = await controlFetch(`/ingest/tickets/${req.params.id}/replies`, {
        method: 'POST',
        body: req.body || {},
      })
      return ok(res, data)
    } catch (err) {
      return forwardError(err, res)
    }
  })
)

router.delete(
  '/tickets/:id',
  asyncHandler(async (req, res) => {
    try {
      const data = await controlFetch(`/ingest/tickets/${req.params.id}`, { method: 'DELETE' })
      return ok(res, data)
    } catch (err) {
      return forwardError(err, res)
    }
  })
)

router.delete(
  '/tickets',
  asyncHandler(async (req, res) => {
    try {
      const data = await controlFetch('/ingest/tickets', { method: 'DELETE' })
      return ok(res, data)
    } catch (err) {
      return forwardError(err, res)
    }
  })
)

router.post(
  '/errors',
  asyncHandler(async (req, res) => {
    try {
      const data = await controlFetch('/ingest/errors', { method: 'POST', body: req.body || {} })
      return ok(res, data, 201)
    } catch (err) {
      return forwardError(err, res)
    }
  })
)

export default router
