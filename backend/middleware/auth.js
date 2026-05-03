import jwt from 'jsonwebtoken'

export const authMiddleware = (req, res, next) => {
  try {
    const authHeader = req.header('Authorization')
    if (!authHeader) {
      console.warn('Auth Failure: Missing Authorization header')
      return res.status(401).json({ message: 'Authentication required' })
    }

    const token = authHeader.replace('Bearer ', '')
    if (!token) {
      console.warn('Auth Failure: Token missing from Bearer header')
      return res.status(401).json({ message: 'Authentication required' })
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET)
    req.adminId = decoded.id
    next()
  } catch (error) {
    console.error(`Auth Failure: ${error.message} for token: ${req.header('Authorization')?.substring(0, 20)}...`)
    res.status(401).json({ message: 'Invalid or expired token' })
  }
}

