import { useState, useEffect } from 'react'
import API from '../api'
import Sidebar from '../components/Sidebar'
import TopNav from '../components/TopNav'

export default function ManageExamHalls() {
  const [halls, setHalls] = useState([])
  const [exams, setExams] = useState([])
  const [studentCount, setStudentCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [hallForm, setHallForm] = useState({ hallName: '', capacity: '', rows: '', columns: '' })
  const [examForm, setExamForm] = useState({ examName: '', subject: '', examDate: '' })
  const [showHallForm, setShowHallForm] = useState(false)
  const [showExamForm, setShowExamForm] = useState(false)
  const [editingHall, setEditingHall] = useState(null)
  
  // New State variables for error, success, and submission status
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    try {
      const [hallsRes, examsRes, studentsRes] = await Promise.all([
        API.get('/halls'), 
        API.get('/exams'),
        API.get('/students')
      ])
      setHalls(hallsRes.data)
      setExams(examsRes.data)
      setStudentCount(studentsRes.data.length)
    } catch (err) {
      console.error('Fetch error:', err)
    } finally {
      setLoading(false)
    }
  }


  const handleAddHall = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess('')

    // Frontend validation
    const capacity = Number(hallForm.capacity)
    const rows = Number(hallForm.rows)
    const columns = Number(hallForm.columns)

    if (rows * columns < capacity) {
      setError('Rows x Columns must be >= capacity')
      return // Prevent API Call
    }

    setIsSubmitting(true)
    console.log('--- Saving Hall ---')
    console.log('Mode:', editingHall ? 'EDIT' : 'CREATE')
    console.log('Payload:', hallForm)
    
    try {
      if (editingHall) {
        const response = await API.put(`/halls/${editingHall._id}`, hallForm)
        console.log('Update successful:', response.data)
        setSuccess('Hall updated successfully!')
      } else {
        const response = await API.post('/halls', hallForm)
        console.log('Creation successful:', response.data)
        setSuccess('Hall created successfully!')
      }
      
      // Clear form and refersh data
      setHallForm({ hallName: '', capacity: '', rows: '', columns: '' })
      setEditingHall(null)
      await fetchData()
      
      // Auto-hide form & message after success
      setTimeout(() => {
        setSuccess('')
        setShowHallForm(false)
      }, 2000)
    } catch (err) {
      const errorMessage = err.response?.data?.message || err.message || 'An error occurred while saving the hall'
      setError(errorMessage)
      console.error('Hall save error:', errorMessage)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDeleteHall = async (id) => {
    if (!window.confirm('Delete this hall?')) return
    try {
      await API.delete(`/halls/${id}`)
      fetchData()
    } catch (err) {
      console.error('Delete error:', err)
    }
  }

  const handleDeleteAllHalls = async () => {
    if (!window.confirm('CRITICAL WARNING: Are you sure you want to delete all halls? This will remove all seating configurations.')) return
    
    try {
      await API.delete('/halls/delete-all')
      setHalls([])
      fetchData()
      alert('All halls and their seating configurations have been deleted.')
    } catch (err) {
      console.error('Delete all halls error:', err)
      alert('Failed to delete all halls: ' + (err.response?.data?.message || err.message))
    }
  }

  const handleEditHall = (hall) => {
    setEditingHall(hall)
    setHallForm({ hallName: hall.hallName, capacity: hall.capacity, rows: hall.rows, columns: hall.columns })
    setError('')
    setSuccess('')
    setShowHallForm(true)
  }

  const handleAddExam = async (e) => {
    e.preventDefault()
    try {
      await API.post('/exams', examForm)
      setExamForm({ examName: '', subject: '', examDate: '' })
      setShowExamForm(false)
      fetchData()
    } catch (err) {
      console.error('Exam save error:', err)
    }
  }

  const handleDeleteExam = async (id) => {
    if (!window.confirm('Delete this exam?')) return
    try {
      await API.delete(`/exams/${id}`)
      fetchData()
    } catch (err) {
      console.error('Delete error:', err)
    }
  }

  const handleDeleteAllExams = async () => {
    if (!window.confirm('CRITICAL WARNING: Are you sure you want to delete all exams? This will also remove all associated seating configurations.')) return
    
    try {
      await API.delete('/exams/delete-all')
      setExams([])
      fetchData()
      alert('All exams and their seating configurations have been deleted.')
    } catch (err) {
      console.error('Delete all exams error:', err)
      alert('Failed to delete all exams: ' + (err.response?.data?.message || err.message))
    }
  }

  const totalCapacity = halls.reduce((sum, h) => sum + (h.capacity || 0), 0)
  const utilizationPercentage = totalCapacity > 0 ? Math.round((studentCount / totalCapacity) * 100) : 0


  return (
    <div className="min-h-screen bg-background text-on-surface overflow-x-hidden">
      <Sidebar />
      <main className="lg:ml-64 min-h-screen flex flex-col transition-all duration-300">
        <TopNav />
        <div className="flex-1 p-8 space-y-8 max-w-7xl mx-auto w-full">
          {/* Hero Header Section */}
          <div className="flex justify-between items-end">
            <div>
              <span className="font-label text-[10px] font-bold uppercase tracking-[0.2em] text-primary mb-2 block">Infrastructure Management</span>
              <h1 className="text-4xl font-extrabold tracking-tight text-on-surface mb-2 font-headline">Manage Halls</h1>
              <p className="text-on-surface-variant max-w-md font-body text-sm leading-relaxed">
                Curate and organize physical examination spaces. Configure seating grids and define volume parameters.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button 
                onClick={handleDeleteAllHalls}
                disabled={halls.length === 0}
                className="group flex items-center gap-2 bg-error/10 hover:bg-error/20 border border-error/50 px-6 py-3 rounded-xl transition-all duration-300 shadow-sm text-error disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <span className="material-symbols-outlined">delete_forever</span>
                <span className="font-headline text-sm font-bold">Clear All Halls</span>
              </button>
              <button 
                onClick={() => { 
                  setShowExamForm(!showExamForm); 
                  setShowHallForm(false);
                }} 
                className="group flex items-center gap-2 bg-surface-container-high hover:bg-surface-bright px-6 py-3 rounded-xl transition-all duration-300 shadow-sm border border-outline-variant/10"
              >
                <span className="material-symbols-outlined text-tertiary">event_note</span>
                <span className="font-headline text-sm font-bold text-on-surface">Add Exam</span>
              </button>
              <button 
                onClick={() => { 
                  setShowHallForm(!showHallForm); 
                  setShowExamForm(false);
                  setError('');
                  setSuccess('');
                }} 
                className="group flex items-center gap-2 bg-primary text-on-primary px-6 py-3 rounded-xl transition-all duration-300 shadow-lg shadow-primary/20 hover:scale-[1.02]"
              >
                <span className="material-symbols-outlined">add</span>
                <span className="font-headline text-sm font-bold">Add New Hall</span>
              </button>
            </div>
          </div>


          {/* Add Exam Form */}
          {showExamForm && (
            <div className="rounded-xl border border-outline-variant/15 p-8 bg-surface-container-low">
              <h2 className="text-2xl font-bold tracking-tight text-on-surface mb-6 font-headline">Create Exam</h2>
              <form onSubmit={handleAddExam} className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="space-y-2">
                  <label className="font-label text-[10px] font-bold uppercase tracking-widest text-outline">Exam Name</label>
                  <input value={examForm.examName} onChange={(e) => setExamForm({ ...examForm, examName: e.target.value })} required className="w-full bg-surface-container-lowest border-none rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-primary/50 text-on-surface placeholder:text-outline-variant" placeholder="e.g. CS102-FINAL" />
                </div>
                <div className="space-y-2">
                  <label className="font-label text-[10px] font-bold uppercase tracking-widest text-outline">Subject</label>
                  <input value={examForm.subject} onChange={(e) => setExamForm({ ...examForm, subject: e.target.value })} required className="w-full bg-surface-container-lowest border-none rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-primary/50 text-on-surface placeholder:text-outline-variant" placeholder="e.g. Data Structures" />
                </div>
                <div className="space-y-2">
                  <label className="font-label text-[10px] font-bold uppercase tracking-widest text-outline">Exam Date</label>
                  <input type="date" value={examForm.examDate} onChange={(e) => setExamForm({ ...examForm, examDate: e.target.value })} required className="w-full bg-surface-container-lowest border-none rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-primary/50 text-on-surface" />
                </div>
                <div className="md:col-span-3 flex justify-end gap-4 mt-4">
                  <button type="button" onClick={() => setShowExamForm(false)} className="px-6 py-2.5 rounded-xl text-sm font-bold text-on-surface-variant hover:bg-surface-container-highest transition-colors">Cancel</button>
                  <button type="submit" className="primary-gradient px-8 py-2.5 rounded-xl text-sm font-bold text-on-primary shadow-xl shadow-primary/20 hover:shadow-primary/40 transition-all">Create Exam</button>
                </div>
              </form>
            </div>
          )}

          {/* Add Hall Form */}
          {showHallForm && (
            <div className="rounded-xl border border-outline-variant/15 p-8 bg-surface-container-low mb-8">
              <div className="flex items-start justify-between mb-8">
                <div>
                  <h2 className="text-2xl font-bold tracking-tight text-on-surface font-headline">Configuration Terminal</h2>
                  <p className="text-sm text-on-surface-variant">Define spatial parameters for seating logic.</p>
                </div>
                <div className="h-12 w-12 rounded-xl bg-primary/5 flex items-center justify-center">
                  <span className="material-symbols-outlined text-primary">settings_input_component</span>
                </div>
              </div>

              {/* Error and Success Messages */}
              {error && (
                <div className="mb-6 p-4 rounded-xl bg-error/10 border border-error/20 flex items-center gap-3">
                  <span className="material-symbols-outlined text-error">error</span>
                  <p className="text-sm font-medium text-error">{error}</p>
                </div>
              )}
              {success && (
                <div className="mb-6 p-4 rounded-xl bg-tertiary/10 border border-tertiary/20 flex items-center gap-3">
                  <span className="material-symbols-outlined text-tertiary">check_circle</span>
                  <p className="text-sm font-medium text-tertiary">{success}</p>
                </div>
              )}

              <form onSubmit={handleAddHall} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <div className="space-y-2">
                  <label className="font-label text-[10px] font-bold uppercase tracking-widest text-outline">Hall Identifier</label>
                  <input value={hallForm.hallName} onChange={(e) => setHallForm({ ...hallForm, hallName: e.target.value })} required disabled={isSubmitting} className="w-full bg-surface-container-lowest border-none rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-primary/50 text-on-surface placeholder:text-outline-variant disabled:opacity-50" placeholder="e.g. Grand Theatre" />
                </div>
                <div className="space-y-2">
                  <label className="font-label text-[10px] font-bold uppercase tracking-widest text-outline">Max Capacity</label>
                  <input type="number" value={hallForm.capacity} onChange={(e) => setHallForm({ ...hallForm, capacity: Number(e.target.value) })} required disabled={isSubmitting} className="w-full bg-surface-container-lowest border-none rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-primary/50 text-on-surface placeholder:text-outline-variant disabled:opacity-50" placeholder="000" />
                </div>
                <div className="space-y-2">
                  <label className="font-label text-[10px] font-bold uppercase tracking-widest text-outline">Row Count</label>
                  <input type="number" value={hallForm.rows} onChange={(e) => setHallForm({ ...hallForm, rows: Number(e.target.value) })} required disabled={isSubmitting} className="w-full bg-surface-container-lowest border-none rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-primary/50 text-on-surface placeholder:text-outline-variant disabled:opacity-50" placeholder="Rows" />
                </div>
                <div className="space-y-2">
                  <label className="font-label text-[10px] font-bold uppercase tracking-widest text-outline">Column Count</label>
                  <input type="number" value={hallForm.columns} onChange={(e) => setHallForm({ ...hallForm, columns: Number(e.target.value) })} required disabled={isSubmitting} className="w-full bg-surface-container-lowest border-none rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-primary/50 text-on-surface placeholder:text-outline-variant disabled:opacity-50" placeholder="Cols" />
                </div>
                <div className="lg:col-span-4 flex justify-end gap-4 mt-4">
                  <button type="button" onClick={() => { setShowHallForm(false); setEditingHall(null); setHallForm({ hallName: '', capacity: '', rows: '', columns: '' }); setError(''); setSuccess(''); }} disabled={isSubmitting} className="px-6 py-2.5 rounded-xl text-sm font-bold text-on-surface-variant hover:bg-surface-container-highest transition-colors disabled:opacity-50">Discard Draft</button>
                  <button type="submit" disabled={isSubmitting} className="primary-gradient px-8 py-2.5 rounded-xl text-sm font-bold text-on-primary shadow-xl shadow-primary/20 hover:shadow-primary/40 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2">
                    {isSubmitting ? (
                      <><span className="material-symbols-outlined animate-spin text-sm">progress_activity</span> Processing</>
                    ) : (
                      editingHall ? 'Update Hall' : 'Execute Registration'
                    )}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Bento Grid - Stats & Content */}
          <div className="grid grid-cols-12 gap-6">
            {/* Quick Stats */}
            <div className="col-span-12 lg:col-span-3 space-y-6">
              <div className="p-6 rounded-xl bg-surface-container-high relative overflow-hidden group">
                <div className="absolute -right-4 -top-4 text-primary opacity-5 group-hover:opacity-10 transition-opacity">
                  <span className="material-symbols-outlined text-9xl">meeting_room</span>
                </div>
                <p className="font-label text-[10px] font-bold uppercase tracking-widest text-on-surface-variant mb-4">Total Halls</p>
                <h3 className="text-5xl font-extrabold text-on-surface font-headline">{halls.length}</h3>
              </div>
              <div className="p-6 rounded-xl bg-surface-container-low border border-outline-variant/10 shadow-sm relative overflow-hidden">
                <p className="font-label text-[10px] font-bold uppercase tracking-widest text-on-surface-variant mb-4">Total Capacity</p>
                <h3 className="text-4xl font-extrabold text-on-surface font-headline">{totalCapacity.toLocaleString()}</h3>
                <div className="mt-4 h-1 w-full bg-surface-container-highest rounded-full overflow-hidden">
                  <div className="h-full bg-primary transition-all duration-700" style={{ width: `${utilizationPercentage}%` }}></div>
                </div>
                <p className="text-[10px] text-outline mt-2">{utilizationPercentage}% current utilization</p>
              </div>

              <div className="p-6 rounded-xl bg-surface-container-high relative overflow-hidden">
                <p className="font-label text-[10px] font-bold uppercase tracking-widest text-on-surface-variant mb-4">Exams</p>
                <h3 className="text-4xl font-extrabold text-on-surface font-headline">{exams.length}</h3>
              </div>
            </div>

            {/* Halls Data Table */}
            <div className="col-span-12 lg:col-span-9">
              <div className="bg-surface-container-high rounded-xl overflow-hidden shadow-xl shadow-black/20">
                <div className="px-8 py-6 flex justify-between items-center bg-surface-container-highest/30">
                  <h2 className="font-headline text-lg font-bold text-indigo-100">Active Hall Inventory</h2>
                </div>
                <div className="overflow-x-auto no-scrollbar">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-surface-container-highest/50">
                        <th className="px-8 py-4 font-label text-[10px] font-bold uppercase tracking-widest text-on-surface-variant">Hall Name</th>
                        <th className="px-8 py-4 font-label text-[10px] font-bold uppercase tracking-widest text-on-surface-variant">Capacity</th>
                        <th className="px-8 py-4 font-label text-[10px] font-bold uppercase tracking-widest text-on-surface-variant">Matrix (R x C)</th>
                        <th className="px-8 py-4 font-label text-[10px] font-bold uppercase tracking-widest text-on-surface-variant text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {halls.length === 0 ? (
                        <tr>
                          <td className="px-8 py-16 text-center" colSpan={4}>
                            <div className="flex flex-col items-center opacity-40">
                              <span className="material-symbols-outlined text-6xl mb-4">meeting_room</span>
                              <p className="text-sm">No halls added yet.</p>
                            </div>
                          </td>
                        </tr>
                      ) : (
                        halls.map((hall) => (
                          <tr key={hall._id} className="group hover:bg-surface-container-highest/40 transition-colors">
                            <td className="px-8 py-5">
                              <div className="flex items-center gap-3">
                                <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                                  <span className="material-symbols-outlined">apartment</span>
                                </div>
                                <div>
                                  <p className="font-headline text-sm font-bold text-on-surface">{hall.hallName}</p>
                                </div>
                              </div>
                            </td>
                            <td className="px-8 py-5">
                              <span className="px-3 py-1 rounded-full bg-secondary-container text-on-secondary-container text-[10px] font-bold">{hall.capacity} Students</span>
                            </td>
                            <td className="px-8 py-5 font-mono text-xs text-on-surface-variant">
                              {hall.rows} Rows x {hall.columns} Cols
                            </td>
                            <td className="px-8 py-5 text-right">
                              <div className="flex justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                <button onClick={() => handleEditHall(hall)} className="p-2 hover:text-primary transition-colors"><span className="material-symbols-outlined text-lg">edit</span></button>
                                <button onClick={() => handleDeleteHall(hall._id)} className="p-2 hover:text-error transition-colors"><span className="material-symbols-outlined text-lg">delete</span></button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Exams Table */}
              {exams.length > 0 && (
                <div className="bg-surface-container-high rounded-xl overflow-hidden shadow-xl shadow-black/20 mt-6">
                  <div className="px-8 py-6 flex justify-between items-center bg-surface-container-highest/30">
                    <h2 className="font-headline text-lg font-bold text-indigo-100">Scheduled Exams</h2>
                    <button 
                      onClick={handleDeleteAllExams}
                      className="group flex items-center gap-2 bg-error/10 hover:bg-error/20 border border-error/50 px-4 py-2 rounded-lg transition-all duration-300 shadow-sm text-error"
                    >
                      <span className="material-symbols-outlined text-[18px]">delete_forever</span>
                      <span className="font-headline text-xs font-bold uppercase tracking-widest">Clear All Exams</span>
                    </button>
                  </div>
                  <div className="overflow-x-auto no-scrollbar">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-surface-container-highest/50">
                          <th className="px-8 py-4 font-label text-[10px] font-bold uppercase tracking-widest text-on-surface-variant">Exam Name</th>
                          <th className="px-8 py-4 font-label text-[10px] font-bold uppercase tracking-widest text-on-surface-variant">Subject</th>
                          <th className="px-8 py-4 font-label text-[10px] font-bold uppercase tracking-widest text-on-surface-variant">Date</th>
                          <th className="px-8 py-4 text-right"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {exams.map((exam) => (
                          <tr key={exam._id} className="group hover:bg-surface-container-highest/40 transition-colors">
                            <td className="px-8 py-5 text-sm font-bold text-on-surface">{exam.examName}</td>
                            <td className="px-8 py-5 text-sm text-on-surface-variant">{exam.subject}</td>
                            <td className="px-8 py-5 text-sm text-on-surface-variant">{new Date(exam.examDate).toLocaleDateString()}</td>
                            <td className="px-8 py-5 text-right">
                              <div className="flex justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                <button onClick={() => handleDeleteExam(exam._id)} className="p-2 hover:text-error transition-colors"><span className="material-symbols-outlined text-lg">delete</span></button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          </div>


        </div>
      </main>
    </div>
  )
}
