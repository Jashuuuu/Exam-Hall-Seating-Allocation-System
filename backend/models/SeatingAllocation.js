import mongoose from 'mongoose'

const seatingAllocationSchema = new mongoose.Schema({
  studentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Student',
    required: true,
  },
  examId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Exam',
    required: true,
  },
  hallId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Hall',
    required: true,
  },
  seatNumber: {
    type: String,
    required: true,
  },
  row: {
    type: Number,
    required: true,
  },
  column: {
    type: Number,
    required: true,
  },
}, { timestamps: true })

// Compound index to prevent duplicate allocations
seatingAllocationSchema.index({ studentId: 1, examId: 1 }, { unique: true })
seatingAllocationSchema.index({ examId: 1, hallId: 1, seatNumber: 1 }, { unique: true })

export default mongoose.model('SeatingAllocation', seatingAllocationSchema)
