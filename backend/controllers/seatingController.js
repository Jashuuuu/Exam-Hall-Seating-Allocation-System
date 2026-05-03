import Student from '../models/Student.js'
import Exam from '../models/Exam.js'
import Hall from '../models/Hall.js'
import SeatingAllocation from '../models/SeatingAllocation.js'

export const getSeatingAllocations = async (req, res) => {
  try {
    const allocations = await SeatingAllocation.find()
      .populate('studentId', 'name rollNumber branch')
      .populate('examId', 'examName subject examDate')
      .populate('hallId', 'hallName capacity rows columns')
      .sort({ seatNumber: 1 })
    res.json(allocations)
  } catch (error) {
    res.status(500).json({ message: error.message })
  }
}

export const getSeatingByExamAndHall = async (req, res) => {
  try {
    const { examId, hallId } = req.params
    const allocations = await SeatingAllocation.find({ examId, hallId })
      .populate('studentId', 'name rollNumber branch')
      .populate('examId', 'examName subject examDate')
      .populate('hallId', 'hallName capacity rows columns')
      .sort({ row: 1, column: 1 })
    res.json(allocations)
  } catch (error) {
    res.status(500).json({ message: error.message })
  }
}

export const generateAllocation = async (req, res) => {
  try {
    const { examId } = req.body
    if (!examId) {
      return res.status(400).json({ message: 'Exam ID is required' })
    }

    const exam = await Exam.findById(examId)
    if (!exam) {
      return res.status(404).json({ message: 'Exam not found' })
    }

    // Delete existing allocations for this exam
    await SeatingAllocation.deleteMany({ examId })

    // CLEANUP: Remove any existing allocations that have no student associated (legacy data)
    await SeatingAllocation.deleteMany({ studentId: null })

    // Get all students and halls
    // We want to interleave students by branch to avoid grouping same branch students together.
    const rawStudents = await Student.find().sort({ rollNumber: 1 })
    const halls = await Hall.find().sort({ capacity: -1 })

    if (rawStudents.length === 0) {
      return res.status(400).json({ message: 'No students available for allocation' })
    }
    if (halls.length === 0) {
      return res.status(400).json({ message: 'No halls available for allocation' })
    }

    // Interleave students by branch
    const branchMap = {}
    rawStudents.forEach(s => {
      if (!branchMap[s.branch]) branchMap[s.branch] = []
      branchMap[s.branch].push(s)
    })
    
    const branches = Object.keys(branchMap)
    const students = []
    let totalAdded = 0
    let index = 0
    
    while (totalAdded < rawStudents.length) {
      const branch = branches[index % branches.length]
      if (branchMap[branch].length > 0) {
        students.push(branchMap[branch].shift())
        totalAdded++
      }
      index++
    }

    // Check total capacity
    const totalCapacity = halls.reduce((sum, h) => sum + h.capacity, 0)
    if (totalCapacity < students.length) {
      return res.status(400).json({
        message: `Not enough capacity. Students: ${students.length}, Total capacity: ${totalCapacity}`,
      })
    }

    // Allocation Algorithm: Fill halls row-wise based on capacity
    const allocations = []
    let studentIndex = 0

    for (const hall of halls) {
      // STOP immediately if all students are allocated
      if (studentIndex >= students.length) break

      const hallCapacity = hall.capacity
      const hallRows = hall.rows
      const hallCols = hall.columns

      let seatCount = 0

      // Column-first logic for assigning seats
      for (let col = 0; col < hallCols && seatCount < hallCapacity && studentIndex < students.length; col++) {
        for (let row = 0; row < hallRows && seatCount < hallCapacity && studentIndex < students.length; row++) {
          const student = students[studentIndex]
          if (!student) break // Final safety break

          const seatNumber = `S${(col * hallRows) + row + 1}`

          allocations.push({
            studentId: student._id,
            examId: exam._id,
            hallId: hall._id,
            seatNumber,
            row,
            column: col,
          })

          seatCount++
          studentIndex++
        }
      }
    }

    // Bulk insert
    const saved = await SeatingAllocation.insertMany(allocations)

    res.status(201).json({
      message: 'Seating allocation generated successfully',
      totalAllocated: saved.length,
      hallsUsed: [...new Set(saved.map(a => a.hallId.toString()))].length,
    })
  } catch (error) {
    res.status(500).json({ message: error.message })
  }
}

export const clearSeating = async (req, res) => {
  try {
    const { examId, hallId } = req.query
    if (!examId || !hallId) {
      return res.status(400).json({ message: 'Exam ID and Hall ID are required to clear seating' })
    }

    const result = await SeatingAllocation.deleteMany({ examId, hallId })
    res.json({
      message: 'Seating allocations cleared successfully',
      deletedCount: result.deletedCount
    })
  } catch (error) {
    res.status(500).json({ message: error.message })
  }
}

export const deleteAllocation = async (req, res) => {
  try {
    const allocation = await SeatingAllocation.findByIdAndDelete(req.params.id)
    if (!allocation) {
      return res.status(404).json({ message: 'Allocation not found' })
    }
    res.json({ message: 'Allocation deleted successfully' })
  } catch (error) {
    res.status(500).json({ message: error.message })
  }
}
