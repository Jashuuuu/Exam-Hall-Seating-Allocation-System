import mongoose from 'mongoose'
import Student from '../models/Student.js'
import Hall from '../models/Hall.js'
import SeatingAllocation from '../models/SeatingAllocation.js'

export const getStudents = async (req, res) => {
  try {
    const students = await Student.find().sort({ createdAt: -1 })
    res.json(students)
  } catch (error) {
    res.status(500).json({ message: error.message })
  }
}

export const addStudent = async (req, res) => {
  try {
    const { name, rollNumber, branch } = req.body
    if (!name || !rollNumber || !branch) {
      return res.status(400).json({ message: 'Name, roll number, and branch are required' })
    }

    const existing = await Student.findOne({ rollNumber })
    if (existing) {
      return res.status(400).json({ message: 'Student with this roll number already exists' })
    }

    const student = new Student({ name, rollNumber, branch })
    await student.save()
    res.status(201).json(student)
  } catch (error) {
    res.status(500).json({ message: error.message })
  }
}

const normalize = (str) => str?.toLowerCase().replace(/[^a-z0-9]/g, '') || ''

const mappingEngine = (row) => {
  const mapped = { name: '', rollNumber: '', branch: '' }
  const headers = Object.keys(row)
  
  headers.forEach(key => {
    const normKey = normalize(key)
    const val = String(row[key] || '').trim()
    if (!val) return // Skip empty values

    // 1. Map Name: contains 'name' or exactly 'student'
    if (normKey.includes('name') || normKey === 'student') {
      if (!mapped.name) mapped.name = val
    }
    // 2. Map Roll Number: contains 'roll', 'reg', 'id', 'no', or 'studentid'
    else if (normKey.includes('roll') || normKey.includes('reg') || normKey.includes('id') || normKey.includes('no') || normKey === 'studentid') {
      if (!mapped.rollNumber) mapped.rollNumber = val
    }
    // 3. Map Branch: contains 'branch', 'dept', 'department', 'course', 'program', 'stream'
    else if (normKey.includes('branch') || normKey.includes('dept') || normKey.includes('department') || normKey.includes('course') || normKey.includes('program') || normKey.includes('stream')) {
      if (!mapped.branch) mapped.branch = val.toUpperCase()
    }
  })
  
  return mapped
}

export const bulkAddStudents = async (req, res) => {
  console.log('--- Transactional Seating Allocation Sync Starting ---')
  
  const session = await mongoose.startSession()
  session.startTransaction()

  try {
    const { students, examId, hallId } = req.body
    if (!students || !Array.isArray(students) || students.length === 0) {
      await session.abortTransaction()
      session.endSession()
      return res.status(400).json({ message: 'No student data received' })
    }

    // 1. HARD VALIDATION: Context Requirement
    if (!examId || !hallId) {
      await session.abortTransaction()
      session.endSession()
      return res.status(400).json({ message: 'Exam ID and Hall ID are required for seating sync' })
    }

    // 2. HALL CAPACITY VALIDATION
    const hall = await Hall.findById(hallId).session(session)
    if (!hall) {
      await session.abortTransaction()
      session.endSession()
      return res.status(404).json({ message: 'Target hall not found' })
    }

    if (students.length > hall.capacity) {
      await session.abortTransaction()
      session.endSession()
      return res.status(400).json({ 
        message: `Capacity Violation: Manifest contains ${students.length} students, but Hall "${hall.hallName}" only has ${hall.capacity} seats.` 
      })
    }

    // 3. STUDENT IPSERT (Master List)
    // We use a separate loop to ensure we have the internal _ids for all students
    const studentRecords = []
    for (const s of students) {
      const student = await Student.findOneAndUpdate(
        { rollNumber: s.rollNumber.toUpperCase() },
        { name: s.fullName, branch: s.branch.toUpperCase() },
        { upsert: true, new: true, session }
      )
      studentRecords.push(student)
    }

    // 4. INTERLEAVE BY BRANCH
    // Group students by branch and pick one from each branch round-robin to avoid grouping same branch students
    studentRecords.sort((a, b) => a.rollNumber.localeCompare(b.rollNumber))
    
    const branchMap = {}
    studentRecords.forEach(s => {
      if (!branchMap[s.branch]) branchMap[s.branch] = []
      branchMap[s.branch].push(s)
    })
    
    const branches = Object.keys(branchMap)
    const mixedStudents = []
    let totalAdded = 0
    let mixIndex = 0
    
    while (totalAdded < studentRecords.length) {
      const b = branches[mixIndex % branches.length]
      if (branchMap[b].length > 0) {
        mixedStudents.push(branchMap[b].shift())
        totalAdded++
      }
      mixIndex++
    }

    // 5. CLEAR EXISTING ALLOCATIONS (Idempotency Step)
    await SeatingAllocation.deleteMany({ examId, hallId }).session(session)

    // 6. GENERATE ALLOCATIONS
    const allocations = []
    const { rows, columns } = hall
    let studentIndex = 0

    // Fill row by row, column by column
    for (let r = 0; r < rows && studentIndex < studentRecords.length; r++) {
      for (let c = 0; c < columns && studentIndex < mixedStudents.length; c++) {
        const student = mixedStudents[studentIndex]
        const seatNumber = `${String.fromCharCode(65 + r)}-${String(c + 1).padStart(3, '0')}`

        allocations.push({
          studentId: student._id,
          examId,
          hallId,
          seatNumber,
          row: r,
          column: c
        })
        studentIndex++
      }
    }

    await SeatingAllocation.insertMany(allocations, { session })

    await session.commitTransaction()
    session.endSession()

    console.log(`--- Sync Successful: ${allocations.length} students allocated to ${hall.hallName} ---`)

    res.status(201).json({
      message: 'Manifest synchronized and seating allocated successfully',
      added: allocations.length,
      hallName: hall.hallName,
      examId,
      hallId
    })
  } catch (error) {
    await session.abortTransaction()
    session.endSession()
    console.error('Critical Sync Failure:', error.message)
    res.status(500).json({ message: error.message || 'Error occurred during manifest synchronization' })
  }
}


export const deleteStudent = async (req, res) => {
  console.log(`--- Delete Student Request for ID: ${req.params.id} ---`)
  try {
    const { id } = req.params
    if (!mongoose.Types.ObjectId.isValid(id)) {
      console.warn(`Delete Failure: Invalid ID format: ${id}`)
      return res.status(400).json({ message: 'Invalid student ID format' })
    }

    const student = await Student.findByIdAndDelete(id)
    if (!student) {
      console.warn(`Delete Failure: Student ${id} not found`)
      return res.status(404).json({ message: 'Student not found' })
    }
    console.log(`Student "${student.name}" (Roll: ${student.rollNumber}) deleted successfully.`)
    res.json({ message: 'Student deleted successfully' })
  } catch (error) {
    console.error('Delete Student Error:', error.message)
    res.status(500).json({ message: error.message })
  }
}

export const deleteAllStudents = async (req, res) => {
  console.log('--- Delete All Students Request ---')
  try {
    // Delete all students
    const result = await Student.deleteMany({})
    // Delete all associated seating allocations
    await SeatingAllocation.deleteMany({})
    
    console.log(`Deleted ${result.deletedCount} students and their seating allocations.`)
    res.json({ message: 'All student records and seating allocations deleted successfully' })
  } catch (error) {
    console.error('Delete All Students Error:', error.message)
    res.status(500).json({ message: error.message })
  }
}
