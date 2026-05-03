import dotenv from 'dotenv'
import mongoose from 'mongoose'
import Admin from './models/Admin.js'

dotenv.config()

const createAdmin = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI)
    console.log('Connected to MongoDB')

    // Check if admin already exists
    const existingAdmin = await Admin.findOne({ email: 'admin@sas.io' })
    if (existingAdmin) {
      console.log('Admin already exists with email: admin@sas.io')
      console.log('Password: admin123')
      process.exit(0)
    }

    const admin = new Admin({
      name: 'Admin',
      email: 'admin@sas.io',
      password: 'admin123',
    })

    await admin.save()
    console.log('Admin created successfully!')
    console.log('Email: admin@sas.io')
    console.log('Password: admin123')
    console.log('\nPlease change the password after first login.')

    process.exit(0)
  } catch (error) {
    console.error('Error creating admin:', error)
    process.exit(1)
  }
}

createAdmin()
