import { Router } from 'express'
import { getPolicy } from '../services/controlClient.js'
import { ok } from '../utils/response.js'
import { asyncHandler } from '../middleware/errorHandler.js'

const router = Router()

router.get(
  '/policy',
  asyncHandler(async (req, res) => {
    const policy = await getPolicy(true)
    return ok(res, policy)
  })
)

export default router
