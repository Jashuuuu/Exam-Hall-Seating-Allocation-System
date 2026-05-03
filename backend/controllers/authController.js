import jwt from 'jsonwebtoken'
import Admin from '../models/Admin.js'

export const login = async (req, res) => {
  console.log('--- Login Attempt ---')
  try {
    const { email, password } = req.body
    console.log(`Email provided: ${email}`)

    if (!email || !password) {
      console.warn('Login attempt without email or password')
      return res.status(400).json({ message: 'Email and password are required' })
    }

    const admin = await Admin.findOne({ email })
    if (!admin) {
      console.warn(`Auth Failure: No user found with email ${email}`)
      return res.status(401).json({ message: 'Invalid credentials' })
    }
    console.log(`User found in database: ${admin.email}`)

    const isMatch = await admin.comparePassword(password)
    console.log(`Password comparison result: ${isMatch}`)
    
    if (!isMatch) {
      console.warn(`Auth Failure: Password mismatch for ${email}`)
      return res.status(401).json({ message: 'Invalid credentials' })
    }

    console.log('Login successful, generating token...')
    const token = jwt.sign({ id: admin._id }, process.env.JWT_SECRET, { expiresIn: '24h' })

    res.json({
      token,
      admin: { id: admin._id, name: admin.name, email: admin.email },
    })
  } catch (error) {
    console.error('CRITICAL: Login Controller Error:', error.message)
    res.status(500).json({ message: error.message })
  }
}

export const createAdmin = async (req, res) => {
  try {
    const { name, email, password } = req.body
    if (!name || !email || !password) {
      return res.status(400).json({ message: 'All fields are required' })
    }

    const existingAdmin = await Admin.findOne({ email })
    if (existingAdmin) {
      return res.status(400).json({ message: 'Admin with this email already exists' })
    }

    const admin = new Admin({ name, email, password })
    await admin.save()

    const token = jwt.sign({ id: admin._id }, process.env.JWT_SECRET, { expiresIn: '24h' })

    res.status(201).json({
      token,
      admin: { id: admin._id, name: admin.name, email: admin.email },
    })
  } catch (error) {
    res.status(500).json({ message: error.message })
  }
}
