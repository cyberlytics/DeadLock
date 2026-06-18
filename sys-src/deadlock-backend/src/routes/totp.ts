import { Router } from 'express'
import jwt from 'jsonwebtoken'
import { authenticator } from 'otplib'
import { UserModel } from '../models/User'
import { requireAuth, type AuthRequest } from '../middleware/auth'
import { getJwtSecret } from '../utils/jwt-secret'

const router = Router()
const IS_PROD = process.env.NODE_ENV === 'production'

router.post('/setup', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await UserModel.findById(req.userId)
    if (!user) { res.status(404).json({ error: 'User not found' }); return }

    const secret = authenticator.generateSecret()
    const otpauthUrl = authenticator.keyuri(user.email, 'DeadLock', secret)

    user.totpSecret = secret
    user.totpEnabled = false
    await user.save()

    res.json({ secret, otpauthUrl })
  } catch {
    res.status(500).json({ error: 'Internal error' })
  }
})

router.post('/verify', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { totpCode } = req.body as { totpCode?: string }
    const user = await UserModel.findById(req.userId)
    if (!user) { res.status(404).json({ error: 'User not found' }); return }
    if (!user.totpSecret) { res.status(400).json({ error: 'TOTP not set up' }); return }

    const valid = authenticator.verify({ token: totpCode ?? '', secret: user.totpSecret })
    if (!valid) { res.status(400).json({ error: 'Invalid TOTP code' }); return }

    user.totpEnabled = true
    await user.save()
    res.json({ message: 'TOTP enabled' })
  } catch {
    res.status(500).json({ error: 'Internal error' })
  }
})

router.post('/login', async (req, res) => {
  try {
    const jwtSecret = getJwtSecret()
    const pendingToken = req.cookies?.pendingToken as string | undefined
    if (!pendingToken) { res.status(401).json({ error: 'Unauthorized' }); return }

    let payload: { userId: string; purpose: string }
    try {
      payload = jwt.verify(pendingToken, jwtSecret) as { userId: string; purpose: string }
    } catch {
      res.status(401).json({ error: 'Unauthorized' })
      return
    }
    if (payload.purpose !== 'totp-pending') {
      res.status(401).json({ error: 'Unauthorized' })
      return
    }

    const user = await UserModel.findById(payload.userId)
    if (!user?.totpSecret) { res.status(401).json({ error: 'Unauthorized' }); return }

    const { totpCode } = req.body as { totpCode?: string }
    const valid = authenticator.verify({ token: totpCode ?? '', secret: user.totpSecret })
    if (!valid) { res.status(401).json({ error: 'Invalid TOTP code' }); return }

    const token = jwt.sign({ userId: user._id.toString() }, jwtSecret, { expiresIn: '24h' })
    res.clearCookie('pendingToken')
    res.cookie('token', token, { httpOnly: true, sameSite: 'lax', secure: IS_PROD })
    res.json({ id: user._id.toString(), username: user.username, email: user.email })
  } catch {
    res.status(500).json({ error: 'Internal error' })
  }
})

export default router
