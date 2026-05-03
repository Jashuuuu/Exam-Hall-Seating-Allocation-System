import Exam from '../models/Exam.js'
import SeatingAllocation from '../models/SeatingAllocation.js'

export const getExams = async (req, res) => {
  try {
    const exams = await Exam.find().sort({ examDate: 1 })
    res.json(exams)
  } catch (error) {
    res.status(500).json({ message: error.message })
  }
}

export const addExam = async (req, res) => {
  try {
    const { examName, subject, examDate } = req.body
    if (!examName || !subject || !examDate) {
      return res.status(400).json({ message: 'All fields are required' })
    }

    const exam = new Exam({ examName, subject, examDate })
    await exam.save()
    res.status(201).json(exam)
  } catch (error) {
    res.status(500).json({ message: error.message })
  }
}

export const deleteExam = async (req, res) => {
  try {
    const exam = await Exam.findByIdAndDelete(req.params.id)
    if (!exam) {
      return res.status(404).json({ message: 'Exam not found' })
    }
    res.json({ message: 'Exam deleted successfully' })
  } catch (error) {
    res.status(500).json({ message: error.message })
  }
}

export const deleteAllExams = async (req, res) => {
  console.log('--- Delete All Exams Request ---')
  try {
    const result = await Exam.deleteMany({})
    await SeatingAllocation.deleteMany({})
    
    console.log(`Deleted ${result.deletedCount} exams and their seating configurations.`)
    res.json({ message: 'All exam records and seating allocations deleted successfully' })
  } catch (error) {
    console.error('Delete All Exams Error:', error.message)
    res.status(500).json({ message: error.message })
  }
}
