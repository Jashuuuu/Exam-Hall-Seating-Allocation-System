import Hall from '../models/Hall.js'
import SeatingAllocation from '../models/SeatingAllocation.js'

export const getHalls = async (req, res) => {
  try {
    const halls = await Hall.find().sort({ createdAt: -1 })
    res.json(halls)
  } catch (error) {
    res.status(500).json({ message: error.message })
  }
}

export const addHall = async (req, res) => {
  console.log('--- Add Hall Request Received ---')
  console.log('Data:', req.body)
  try {
    const { hallName, capacity, rows, columns } = req.body
    if (!hallName || !capacity || !rows || !columns) {
      console.warn('Missing required fields for hall creation')
      return res.status(400).json({ message: 'All fields are required' })
    }

    const hall = new Hall({ hallName, capacity, rows, columns })
    await hall.save()
    console.log(`Hall "${hallName}" created successfully in Database.`)
    res.status(201).json(hall)
  } catch (error) {
    console.error('Error in addHall Controller:', error.message)
    res.status(500).json({ message: error.message })
  }
}

export const updateHall = async (req, res) => {
  console.log(`--- Update Hall Request for ID: ${req.params.id} ---`)
  console.log('Update Data:', req.body)
  try {
    const { hallName, capacity, rows, columns } = req.body
    const hall = await Hall.findByIdAndUpdate(
      req.params.id,
      { hallName, capacity, rows, columns },
      { new: true, runValidators: true }
    )
    if (!hall) {
      console.warn(`Update Failure: Hall ${req.params.id} not found`)
      return res.status(404).json({ message: 'Hall not found' })
    }
    console.log(`Hall "${hall.hallName}" updated successfully.`)
    res.json(hall)
  } catch (error) {
    console.error('Update Hall Error:', error.message)
    res.status(500).json({ message: error.message })
  }
}

export const deleteHall = async (req, res) => {
  console.log(`--- Delete Hall Request for ID: ${req.params.id} ---`)
  try {
    const hall = await Hall.findByIdAndDelete(req.params.id)
    if (!hall) {
      console.warn(`Delete Failure: Hall ${req.params.id} not found`)
      return res.status(404).json({ message: 'Hall not found' })
    }
    console.log(`Hall "${hall.hallName}" deleted successfully.`)
    res.json({ message: 'Hall deleted successfully' })
  } catch (error) {
    console.error('Delete Hall Error:', error.message)
    res.status(500).json({ message: error.message })
  }
}

export const deleteAllHalls = async (req, res) => {
  console.log('--- Delete All Halls Request ---')
  try {
    const result = await Hall.deleteMany({})
    await SeatingAllocation.deleteMany({})
    
    console.log(`Deleted ${result.deletedCount} halls and their seating configurations.`)
    res.json({ message: 'All hall configurations and seating allocations deleted successfully' })
  } catch (error) {
    console.error('Delete All Halls Error:', error.message)
    res.status(500).json({ message: error.message })
  }
}
