import mongoose from 'mongoose'

const hallSchema = new mongoose.Schema({
  hallName: {
    type: String,
    required: [true, 'Hall name is required'],
    trim: true,
  },
  capacity: {
    type: Number,
    required: [true, 'Capacity is required'],
    min: [1, 'Capacity must be at least 1'],
  },
  rows: {
    type: Number,
    required: [true, 'Row count is required'],
    min: [1, 'Must have at least 1 row'],
  },
  columns: {
    type: Number,
    required: [true, 'Column count is required'],
    min: [1, 'Must have at least 1 column'],
  },
}, { timestamps: true })

// Validate that rows * columns >= capacity
hallSchema.pre('save', function (next) {
  if (this.rows * this.columns < this.capacity) {
    const err = new Error('Rows x Columns must be >= capacity')
    return next(err)
  }
  next()
})

export default mongoose.model('Hall', hallSchema)
