import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import API from '../api'
import Sidebar from '../components/Sidebar'
import TopNav from '../components/TopNav'

export default function SeatingReport() {
  const [allocations, setAllocations] = useState([])
  const [filtered, setFiltered] = useState([])
  const [searchTerm, setSearchTerm] = useState('')
  const [hallFilter, setHallFilter] = useState('all')
  const [branchFilter, setBranchFilter] = useState('all')
  const [halls, setHalls] = useState([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const perPage = 10

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    try {
      const [allocRes, hallsRes] = await Promise.all([API.get('/seating'), API.get('/halls')])
      // FILTER: Only keep allocations where studentId is a valid object
      const cleanAllocations = allocRes.data.filter(a => a.studentId && typeof a.studentId === 'object')
      setAllocations(cleanAllocations)
      setFiltered(cleanAllocations)
      setHalls(hallsRes.data)
    } catch (err) {
      console.error('Fetch error:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let result = allocations
    if (searchTerm) {
      const term = searchTerm.toLowerCase()
      result = result.filter(a =>
        a.studentId?.name?.toLowerCase().includes(term) ||
        a.studentId?.rollNumber?.toLowerCase().includes(term)
      )
    }
    if (hallFilter !== 'all') {
      result = result.filter(a => a.hallId?._id === hallFilter || a.hallId === hallFilter)
    }
    if (branchFilter !== 'all') {
      result = result.filter(a => a.studentId?.branch === branchFilter)
    }
    setFiltered(result)
    setPage(1)
  }, [searchTerm, hallFilter, branchFilter, allocations])

  const branches = [...new Set(allocations.map(a => a.studentId?.branch).filter(Boolean))]

  const downloadPDF = () => {
    if (allocations.length === 0) return
    const doc = new jsPDF()
    doc.setFontSize(18)
    doc.text('Seating Allocation Report', 14, 22)
    doc.setFontSize(10)
    doc.text(`Generated: ${new Date().toLocaleDateString()}`, 14, 30)
    doc.text(`Total Allocations: ${filtered.length}`, 14, 36)

    const tableData = filtered.map(a => [
      a.studentId?.name || 'N/A',
      a.studentId?.rollNumber || 'N/A',
      a.studentId?.branch || 'N/A',
      a.hallId?.hallName || 'N/A',
      a.seatNumber || 'N/A',
    ])

    autoTable(doc, {
      head: [['Student Name', 'Student ID', 'Branch', 'Hall', 'Seat']],
      body: tableData,
      startY: 42,
      styles: { fontSize: 8 },
      headStyles: { fillColor: [101, 61, 224] },
    })

    doc.save('seating_report.pdf')
  }

  const handlePrint = () => {
    if (allocations.length > 0) {
      window.print()
    }
  }

  const handleDeleteStudent = async (studentId) => {
    if (!studentId) return
    if (!window.confirm('Are you sure you want to delete this student record? This will also remove their seating allocation.')) return
    try {
      await API.delete(`/students/${studentId}`)
      // Update state immediately to reflect deletion
      const updatedAllocations = allocations.filter(a => a.studentId?._id !== studentId && a.studentId !== studentId)
      setAllocations(updatedAllocations)
      setFiltered(prev => prev.filter(a => a.studentId?._id !== studentId && a.studentId !== studentId))
      alert('Student record deleted successfully.')
    } catch (err) {
      console.error('Delete student error:', err)
      alert('Failed to delete student: ' + (err.response?.data?.message || err.message))
    }
  }

  const handleClearAll = async () => {
    if (hallFilter === 'all') {
      alert('Please select a specific hall first to clear all allocations for it.')
      return
    }
    
    // In this app, exam context is often global or derived. 
    // If not selected, we'll try to find the examId from the first allocation or require selection if we had an exam filter.
    const firstAlloc = filtered.find(a => a.hallId?._id === hallFilter || a.hallId === hallFilter)
    const examId = firstAlloc?.examId?._id || firstAlloc?.examId

    if (!examId) {
      alert('Could not determine exam context for these allocations.')
      return
    }

    if (!window.confirm(`Are you sure you want to PERMANENTLY CLEAR all ${filtered.length} allocations for this hall?`)) return
    
    try {
      setLoading(true)
      await API.delete(`/seating/clear?examId=${examId}&hallId=${hallFilter}`)
      alert('All allocations for this hall have been cleared.')
      fetchData() // Refresh
    } catch (err) {
      console.error('Clear all error:', err)
      alert('Failed to clear allocations: ' + (err.response?.data?.message || err.message))
    } finally {
      setLoading(false)
    }
  }

  const handleDeleteAllStudents = async () => {
    if (!window.confirm('CRITICAL WARNING: Are you sure you want to delete all student records? This will also permanently delete all seating allocations across all halls.')) return
    
    try {
      setLoading(true)
      await API.delete('/students/delete-all')
      alert('All student records and seating allocations have been deleted.')
      setAllocations([])
      setFiltered([])
      fetchData()
    } catch (err) {
      console.error('Delete all students error:', err)
      alert('Failed to delete all students: ' + (err.response?.data?.message || err.message))
    } finally {
      setLoading(false)
    }
  }

  const totalPages = Math.ceil(filtered.length / perPage)
  const paginatedData = filtered.slice((page - 1) * perPage, page * perPage)

  return (
    <div className="flex min-h-screen bg-surface selection:bg-primary/30">
      <Sidebar />
      <main className="ml-64 min-h-screen w-full">
        <TopNav />
        <div className="p-8 max-w-7xl mx-auto">
          {/* Hero Stats / Header */}
          <div className="mb-10 flex flex-col md:flex-row justify-between items-end gap-6">
            <div>
              <h2 className="text-4xl font-extrabold font-headline tracking-tight text-on-surface mb-2">Seating Report</h2>
              <p className="text-on-surface-variant font-body max-w-lg">
                Finalized seat distribution. A total of <span className="text-primary font-semibold">{allocations.length}</span> students have been allocated.
              </p>
            </div>
            <div className="flex gap-3">
              <button 
                onClick={handlePrint} 
                disabled={allocations.length === 0}
                className={`flex items-center gap-2 px-5 py-2.5 rounded-xl transition-all border border-outline-variant/15 text-sm font-medium ${allocations.length === 0 ? 'opacity-40 cursor-not-allowed bg-surface-container text-on-surface-variant' : 'bg-surface-container-high hover:bg-surface-bright text-on-surface'}`}
              >
                <span className="material-symbols-outlined text-[20px]">print</span>
                Print List
              </button>
              <button 
                onClick={downloadPDF} 
                disabled={allocations.length === 0}
                className={`flex items-center gap-2 px-5 py-2.5 rounded-xl transition-all border border-outline-variant/15 text-sm font-medium ${allocations.length === 0 ? 'opacity-40 cursor-not-allowed bg-surface-container text-on-surface-variant' : 'bg-surface-container-high hover:bg-surface-bright text-on-surface'}`}
              >
                <span className="material-symbols-outlined text-[20px]">picture_as_pdf</span>
                Download PDF
              </button>
              {hallFilter !== 'all' && filtered.length > 0 && (
                <button 
                  onClick={handleClearAll} 
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl transition-all border border-error/20 bg-error/5 hover:bg-error/10 text-error text-sm font-extrabold uppercase tracking-widest"
                >
                  <span className="material-symbols-outlined text-[20px]">delete_sweep</span>
                  Clear Hall
                </button>
              )}
              <button 
                onClick={handleDeleteAllStudents} 
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl transition-all border border-error/50 bg-error/10 hover:bg-error/20 text-error text-sm font-extrabold uppercase tracking-widest ml-2"
              >
                <span className="material-symbols-outlined text-[20px]">delete_forever</span>
                Delete All
              </button>
            </div>
          </div>

          {allocations.length === 0 && !loading ? (
            /* Empty State Container */
            <div className="flex flex-col items-center justify-center p-16 mt-8 bg-surface-container-low rounded-xl border border-outline-variant/10 shadow-xl">
              <div className="w-24 h-24 bg-surface-container-highest rounded-full flex items-center justify-center mb-6">
                <span className="material-symbols-outlined text-5xl text-primary/50">dashboard_customize</span>
              </div>
              <h3 className="text-2xl font-bold font-headline text-on-surface mb-3">No seating allocations yet</h3>
              <p className="text-on-surface-variant font-body mb-8 max-w-md text-center leading-relaxed">
                Upload students, add halls, and generate seating to view reports. Once the data exists, your comprehensive charts and tables will appear here.
              </p>
              <Link to="/allocation" className="primary-gradient px-8 py-3.5 rounded-xl text-sm font-bold text-on-primary shadow-xl shadow-primary/20 hover:shadow-primary/40 transition-all hover:scale-105 active:scale-95 flex items-center gap-2">
                <span className="material-symbols-outlined text-lg">auto_awesome</span>
                Generate Seating Now
              </Link>
            </div>
          ) : (
            <>
              {/* Bento Filter Bar */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
                <div className="col-span-1 md:col-span-2 bg-surface-container-high p-4 rounded-xl shadow-sm border border-outline-variant/5">
                  <span className="font-headline text-[10px] uppercase tracking-[0.2em] text-on-surface-variant block mb-2">Search Student</span>
                  <div className="relative">
                    <span className="material-symbols-outlined absolute left-0 top-1/2 -translate-y-1/2 text-primary opacity-60">person_search</span>
                    <input
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="w-full bg-transparent border-b border-outline-variant/30 focus:border-primary border-t-0 border-x-0 rounded-none px-8 py-1 focus:ring-0 text-sm"
                      placeholder="Enter Name or Student ID..."
                    />
                  </div>
                </div>
                <div className="bg-surface-container-high p-4 rounded-xl shadow-sm border border-outline-variant/5">
                  <span className="font-headline text-[10px] uppercase tracking-[0.2em] text-on-surface-variant block mb-2">Exam Hall</span>
                  <select
                    value={hallFilter}
                    onChange={(e) => setHallFilter(e.target.value)}
                    className="w-full bg-transparent border-none p-0 focus:ring-0 text-sm text-on-surface cursor-pointer"
                  >
                    <option value="all" className="bg-surface-container-high">All Venues</option>
                    {halls.map(h => (
                      <option key={h._id} value={h._id} className="bg-surface-container-high">{h.hallName}</option>
                    ))}
                  </select>
                </div>
                <div className="bg-surface-container-high p-4 rounded-xl shadow-sm border border-outline-variant/5">
                  <span className="font-headline text-[10px] uppercase tracking-[0.2em] text-on-surface-variant block mb-2">Branch</span>
                  <select
                    value={branchFilter}
                    onChange={(e) => setBranchFilter(e.target.value)}
                    className="w-full bg-transparent border-none p-0 focus:ring-0 text-sm text-on-surface cursor-pointer"
                  >
                    <option value="all" className="bg-surface-container-high">All Branches</option>
                    {branches.map(b => (
                      <option key={b} value={b} className="bg-surface-container-high">{b}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Data Table Card */}
              <div className="bg-surface-container-low rounded-xl overflow-hidden shadow-2xl border border-outline-variant/10">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-surface-container-high/50">
                        <th className="px-8 py-5 font-headline text-[10px] uppercase tracking-[0.2em] text-on-surface-variant">Student Name</th>
                        <th className="px-8 py-5 font-headline text-[10px] uppercase tracking-[0.2em] text-on-surface-variant">Student ID</th>
                        <th className="px-8 py-5 font-headline text-[10px] uppercase tracking-[0.2em] text-on-surface-variant">Branch</th>
                        <th className="px-8 py-5 font-headline text-[10px] uppercase tracking-[0.2em] text-on-surface-variant">Hall Number</th>
                        <th className="px-8 py-5 font-headline text-[10px] uppercase tracking-[0.2em] text-on-surface-variant">Seat Number</th>
                        <th className="px-8 py-5 font-headline text-[10px] uppercase tracking-[0.2em] text-on-surface-variant text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {paginatedData.length === 0 ? (
                        <tr>
                          <td className="px-8 py-20" colSpan={5}>
                            <div className="flex flex-col items-center justify-center text-center opacity-40">
                              <span className="material-symbols-outlined text-6xl mb-4">search_off</span>
                              <p className="text-sm">No allocations match your filters.</p>
                            </div>
                          </td>
                        </tr>
                      ) : (
                        paginatedData.map((a) => {
                          const initials = (a.studentId?.name || '??').split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
                          return (
                            <tr key={a._id} className="hover:bg-surface-container-highest transition-colors group">
                              <td className="px-8 py-4">
                                <div className="flex items-center gap-3">
                                  <div className="w-8 h-8 rounded-full bg-secondary-container/30 flex items-center justify-center text-primary font-bold text-xs">{initials}</div>
                                  <span className="text-sm font-medium text-on-surface">{a.studentId?.name || 'N/A'}</span>
                                </div>
                              </td>
                              <td className="px-8 py-4 font-mono text-xs text-on-surface-variant">{a.studentId?.rollNumber || 'N/A'}</td>
                              <td className="px-8 py-4 text-xs text-on-surface-variant">{a.studentId?.branch || 'N/A'}</td>
                              <td className="px-8 py-4">
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-primary/10 text-primary uppercase">
                                  {a.hallId?.hallName || 'N/A'}
                                </span>
                              </td>
                              <td className="px-8 py-4 font-headline font-bold text-primary">{a.seatNumber}</td>
                              <td className="px-8 py-4 text-right">
                                {a.studentId?._id && (
                                  <button 
                                    onClick={() => handleDeleteStudent(a.studentId?._id)}
                                    className="p-2 text-on-surface-variant hover:text-error transition-colors rounded-lg hover:bg-error/10"
                                    title="Delete Student Record"
                                  >
                                    <span className="material-symbols-outlined text-lg">delete</span>
                                  </button>
                                )}
                              </td>
                            </tr>
                          )
                        })
                      )}
                    </tbody>
                  </table>
                </div>
                {/* Pagination */}
                {filtered.length > perPage && (
                  <div className="px-8 py-4 bg-surface-container-high/30 flex items-center justify-between border-t border-outline-variant/5">
                    <p className="text-xs text-on-surface-variant">
                      Showing <span className="text-on-surface font-semibold">{(page - 1) * perPage + 1}-{Math.min(page * perPage, filtered.length)}</span> of <span className="text-on-surface font-semibold">{filtered.length}</span> results
                    </p>
                    <div className="flex gap-2">
                      <button
                        onClick={() => setPage(p => Math.max(1, p - 1))}
                        disabled={page === 1}
                        className="p-2 rounded-lg bg-surface-container-high text-on-surface-variant hover:text-on-surface disabled:opacity-30 transition-opacity"
                      >
                        <span className="material-symbols-outlined text-sm">chevron_left</span>
                      </button>
                      {Array.from({ length: totalPages }, (_, i) => (
                        <button
                          key={i}
                          onClick={() => setPage(i + 1)}
                          className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${page === i + 1 ? 'bg-primary text-on-primary' : 'bg-surface-container-high text-on-surface-variant hover:text-on-surface hover:bg-surface-container-highest'}`}
                        >
                          {i + 1}
                        </button>
                      ))}
                      <button
                        onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                        disabled={page === totalPages}
                        className="p-2 rounded-lg bg-surface-container-high text-on-surface-variant hover:text-on-surface disabled:opacity-30 transition-opacity"
                      >
                        <span className="material-symbols-outlined text-sm">chevron_right</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Contextual Insight */}
              <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="col-span-1 bg-surface-container-low p-6 rounded-xl border border-outline-variant/10 shadow-lg">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="p-2 bg-primary/10 rounded-lg text-primary">
                      <span className="material-symbols-outlined text-lg">pie_chart</span>
                    </div>
                    <h3 className="font-headline text-xs uppercase tracking-widest text-on-surface">Space Utilization</h3>
                  </div>
                  <div className="h-2 w-full bg-surface-container-lowest rounded-full mb-2 border border-outline-variant/5 overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-primary to-primary-container rounded-full" style={{ width: `${allocations.length > 0 ? Math.min(100, (allocations.length / (halls.reduce((s, h) => s + h.capacity, 0) || 1)) * 100) : 0}%` }}></div>
                  </div>
                  <p className="text-xs text-on-surface-variant">{allocations.length} seats allocated across all halls.</p>
                </div>
                <div className="col-span-1 md:col-span-2 bg-surface-container-low p-6 rounded-xl border border-outline-variant/10 shadow-lg flex items-center justify-between">
                  <div className="flex flex-col">
                    <h3 className="font-headline text-xs uppercase tracking-widest text-on-surface mb-2">Allocation Summary</h3>
                    <p className="text-xs text-on-surface-variant max-w-sm leading-relaxed">Use the filters above to search and export specific seating data as PDF for distribution.</p>
                  </div>
                  <div className="w-20 h-20 bg-primary/5 rounded-full flex items-center justify-center border border-primary/10">
                    <span className="material-symbols-outlined text-primary text-3xl opacity-80">picture_as_pdf</span>
                  </div>
                </div>
              </div>
            </>
          )}

        </div>
      </main>
    </div>
  )
}
