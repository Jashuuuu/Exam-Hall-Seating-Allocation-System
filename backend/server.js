import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import mongoose from 'mongoose'
import authRoutes from './routes/auth.js'
import studentRoutes from './routes/students.js'
import hallRoutes from './routes/halls.js'
import examRoutes from './routes/exams.js'
import seatingRoutes from './routes/seating.js'

dotenv.config()

const app = express()

app.use(cors())
app.use(express.json())

// Routes
app.use('/api/auth', authRoutes)
app.use('/api/students', studentRoutes)
app.use('/api/halls', hallRoutes)
app.use('/api/exams', examRoutes)
app.use('/api/seating', seatingRoutes)

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() })
})

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('--- Global Error Handler ---')
  console.error(err.stack)
  res.status(500).json({ message: err.message || 'Internal Server Error' })
})

const PORT = process.env.PORT || 5000

console.log('Attempting to connect to MongoDB...')
mongoose.connect(process.env.MONGODB_URI)
  .then(() => {
    console.log('Successfully connected to MongoDB Atlas')
    app.listen(PORT, () => {
      console.log(`Server is running on http://localhost:${PORT}`)
      console.log('Press Ctrl+C to stop')
    })
  })
  .catch((err) => {
    console.error('CRITICAL: MongoDB connection error:', err.message)
    console.error('Check your .env MONGO_URI and IP whitelist in Atlas.')
    process.exit(1)
  })

// Handle process-level errors
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason)
})

process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception thrown:', err)
  process.exit(1)
})
