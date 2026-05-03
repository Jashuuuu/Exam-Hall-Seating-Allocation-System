import { useState, useEffect } from 'react'
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import API from '../api'
import Sidebar from '../components/Sidebar'
import TopNav from '../components/TopNav'

export default function SeatingAllocation() {
  const [halls, setHalls] = useState([])
  const [exams, setExams] = useState([])
  const [selectedExam, setSelectedExam] = useState('')
  const [selectedHall, setSelectedHall] = useState('')
  const [allocations, setAllocations] = useState([])
  const [generating, setGenerating] = useState(false)
  const [seatGrid, setSeatGrid] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    try {
      const [hallsRes, examsRes] = await Promise.all([API.get('/halls'), API.get('/exams')])
      setHalls(hallsRes.data)
      setExams(examsRes.data)
    } catch (err) {
      console.error('Fetch error:', err)
    } finally {
      setLoading(false)
    }
  }

  const fetchAllocations = async () => {
    if (!selectedExam || !selectedHall) return
    try {
      const res = await API.get(`/seating/exam/${selectedExam}/hall/${selectedHall}`)
      setAllocations(res.data)
      buildSeatGrid(res.data)
    } catch (err) {
      console.error('Allocation fetch error:', err)
    }
  }

  const buildSeatGrid = (allocs) => {
    const hall = halls.find(h => h._id === selectedHall)
    if (!hall) return
    const grid = []
    for (let r = 0; r < hall.rows; r++) {
      const row = []
      for (let c = 0; c < hall.columns; c++) {
        const alloc = allocs.find(a => a.row === r && a.column === c)
        row.push(alloc ? { ...alloc, status: 'allocated' } : { status: 'available', row: r, column: c })
      }
      grid.push(row)
    }
    setSeatGrid(grid)
  }

  useEffect(() => {
    if (selectedExam && selectedHall) fetchAllocations()
  }, [selectedExam, selectedHall, halls])

  const handleGenerate = async () => {
    if (!selectedExam) {
      alert('Please select an exam first')
      return
    }
    setGenerating(true)
    try {
      await API.post('/seating/generate', { examId: selectedExam })
      if (selectedHall) fetchAllocations()
      alert('Seating allocation generated successfully!')
    } catch (err) {
      alert('Generation failed: ' + (err.response?.data?.message || 'Server error'))
    } finally {
      setGenerating(false)
    }
  }

  const currentHall = halls.find(h => h._id === selectedHall)
  const currentExam = exams.find(e => e._id === selectedExam)
  const totalAllocated = allocations.length
  const totalCapacity = currentHall ? currentHall.capacity : 0

  const downloadGridPDF = () => {
    if (!currentHall || !currentExam || seatGrid.length === 0) return

    const doc = new jsPDF('landscape')
    doc.setFontSize(16)
    doc.text(`Exam Hall Seating Arrangement - ${currentHall.hallName}`, 14, 20)
    
    doc.setFontSize(11)
    doc.text(`Exam: ${currentExam.examName} (${currentExam.subject})`, 14, 30)
    doc.text(`Date: ${new Date(currentExam.examDate).toLocaleDateString()}`, 14, 36)
    doc.text(`Total Allocated: ${totalAllocated} / Capacity: ${currentHall.capacity}`, 14, 42)

    // Build the grid data for autoTable
    // Each row in seatGrid corresponds to a row in the physical hall
    const tableBody = seatGrid.map(row => {
      return row.map(seat => {
        if (seat.status === 'allocated') {
          // Multiline cell content
          return `${seat.seatNumber}\nReg: ${seat.studentId?.rollNumber || 'N/A'}\nBranch: ${seat.studentId?.branch || 'N/A'}`
        }
        return 'Empty'
      })
    })

    // Create column headers just for layout purposes, though usually exam grids don't need explicit col headers, 
    // autoTable requires a header or we just pass body without head. Let's pass body without head to look like a grid.
    autoTable(doc, {
      body: tableBody,
      startY: 50,
      theme: 'grid',
      styles: {
        fontSize: 10,
        cellPadding: 4,
        halign: 'center',
        valign: 'middle',
        lineColor: [0, 0, 0],
        lineWidth: 0.5,
        minCellHeight: 25
      },
      headStyles: { fillColor: [255, 255, 255], textColor: [0,0,0] },
      alternateRowStyles: { fillColor: [255, 255, 255] }
    })

    const finalY = doc.lastAutoTable.finalY || 50
    doc.setFontSize(10)
    doc.text("Note: Seat No 1 i.e S1 starts from the left corner of the room.", 14, finalY + 10)

    doc.save(`${currentHall.hallName}_seating_grid.pdf`)
  }

  return (
    <div className="min-h-screen bg-surface text-on-surface selection:bg-primary/30 overflow-x-hidden">
      <Sidebar />
      <main className="lg:ml-64 min-h-screen flex flex-col transition-all duration-300">
        <TopNav />
        <div className="p-8 max-w-7xl mx-auto w-full">

        {/* Header Section */}
        <div className="flex flex-col lg:flex-row justify-between items-start gap-8 mb-12">
          <div className="max-w-2xl">
            <div className="inline-block px-3 py-1 bg-secondary-container/30 rounded-lg mb-4">
              <p className="text-[10px] font-bold text-secondary-fixed uppercase tracking-widest">Active Configuration</p>
            </div>
            <h2 className="text-4xl md:text-5xl font-headline font-extrabold text-on-surface tracking-tight leading-tight">
              Spatial <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-tertiary">Orchestration</span>
            </h2>
            <p className="text-on-surface-variant font-body text-lg mt-4 leading-relaxed opacity-80">
              Optimize candidate placement across specialized examination zones using our high-fidelity arrangement engine.
            </p>
          </div>
          <div className="flex flex-col items-end gap-4 shrink-0">
            <div className="flex gap-3">
              <div className="bg-surface-container-high px-6 py-4 rounded-xl border border-white/5 shadow-xl">
                <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-widest mb-1">Total Capacity</p>
                <p className="text-2xl font-headline font-bold text-primary">{totalCapacity.toLocaleString()}</p>
              </div>
              <div className="bg-surface-container-high px-6 py-4 rounded-xl border border-white/5 shadow-xl">
                <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-widest mb-1">Allocated</p>
                <p className="text-2xl font-headline font-bold text-tertiary">{totalAllocated}</p>
              </div>
            </div>
            <button
              onClick={handleGenerate}
              disabled={generating}
              className="w-full bg-gradient-to-br from-primary to-primary-container text-on-primary font-headline text-sm font-extrabold uppercase tracking-widest px-8 py-5 rounded-xl shadow-2xl shadow-primary/20 hover:scale-[1.01] transition-all active:scale-95 flex items-center justify-center gap-3 disabled:opacity-50"
            >
              <span className="material-symbols-outlined">bolt</span>
              {generating ? 'Generating...' : 'Generate Auto-Allocation'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-12 gap-8">
          {/* Side Controls: Exam & Hall Selection */}
          <div className="col-span-12 lg:col-span-3 space-y-6">
            {/* Exam Selection */}
            <div className="bg-surface-container-low rounded-xl p-1 overflow-hidden shadow-sm">
              <p className="px-6 py-4 text-[10px] font-bold text-on-surface-variant uppercase tracking-widest">Exam Selection</p>
              <div className="space-y-1 px-2 pb-2">
                {exams.map((exam) => (
                  <button
                    key={exam._id}
                    onClick={() => setSelectedExam(exam._id)}
                    className={`w-full flex items-center justify-between px-6 py-4 rounded-lg transition-colors ${selectedExam === exam._id ? 'bg-surface-container-high text-primary' : 'hover:bg-surface-container-highest text-on-surface-variant'}`}
                  >
                    <span className="font-headline font-semibold text-sm">{exam.examName}</span>
                    <span className="text-[10px] font-bold opacity-60">{exam.subject}</span>
                  </button>
                ))}
                {exams.length === 0 && (
                  <p className="text-xs text-on-surface-variant/50 px-6 py-4">No exams created yet.</p>
                )}
              </div>
            </div>

            {/* Hall Selection */}
            <div className="bg-surface-container-low rounded-xl p-1 overflow-hidden shadow-sm">
              <p className="px-6 py-4 text-[10px] font-bold text-on-surface-variant uppercase tracking-widest">Hall Selection</p>
              <div className="space-y-1 px-2 pb-2">
                {halls.map((hall) => (
                  <button
                    key={hall._id}
                    onClick={() => setSelectedHall(hall._id)}
                    className={`w-full flex items-center justify-between px-6 py-4 rounded-lg transition-colors ${selectedHall === hall._id ? 'bg-surface-container-high text-primary' : 'hover:bg-surface-container-highest text-on-surface-variant'}`}
                  >
                    <span className="font-headline font-semibold text-sm">{hall.hallName}</span>
                    <span className="text-[10px] font-bold opacity-60">{hall.capacity} S</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Legend */}
            <div className="bg-surface-container-low rounded-xl p-6 border border-white/5">
              <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-widest mb-4">Legend</p>
              <div className="space-y-4">
                <div className="flex items-center gap-4">
                  <div className="w-5 h-5 rounded-md bg-secondary-container"></div>
                  <span className="text-sm font-medium text-on-surface/80">Allocated</span>
                </div>
                <div className="flex items-center gap-4">
                  <div className="w-5 h-5 rounded-md bg-surface-container-highest"></div>
                  <span className="text-sm font-medium text-on-surface/80">Available</span>
                </div>
              </div>
            </div>
          </div>

          {/* Main Interactive Area: Seating Grid */}
          <div className="col-span-12 lg:col-span-9">
            <div className="bg-surface-container-high rounded-2xl p-8 shadow-2xl relative overflow-hidden">
              <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl"></div>
              <div className="flex items-center justify-between mb-8 relative z-10">
                <div>
                  <h3 className="text-xl font-headline font-bold">{currentHall?.hallName || 'Select a Hall'}</h3>
                  <p className="text-xs text-on-surface-variant">
                    {selectedExam ? `Exam: ${exams.find(e => e._id === selectedExam)?.examName || ''}` : 'Select an exam and hall'}
                  </p>
                </div>
              </div>

              {/* Seating Grid Canvas */}
              {seatGrid.length > 0 ? (
                <div className="bg-white text-black rounded-xl p-8 border border-outline-variant/30 overflow-x-auto custom-scrollbar shadow-inner mt-4">
                  {/* Formal Header */}
                  <div className="mb-6 border-b-2 border-black pb-4 text-center">
                    <h2 className="text-2xl font-bold uppercase tracking-wider mb-2">Exam Hall Seating Arrangement</h2>
                    <div className="flex justify-between items-end text-sm font-semibold">
                      <div className="text-left">
                        <p>Hall No: <span className="text-lg">{currentHall.hallName}</span></p>
                        <p>Capacity: {currentHall.capacity}</p>
                      </div>
                      <div className="text-right">
                        <p>Exam: {currentExam?.examName} ({currentExam?.subject})</p>
                        <p>Date: {new Date(currentExam?.examDate).toLocaleDateString()}</p>
                      </div>
                    </div>
                  </div>

                  {/* Grid Area */}
                  <div className="flex justify-center w-full mb-6 overflow-x-auto pb-4">
                    <div 
                      className="grid gap-4" 
                      style={{ gridTemplateColumns: `repeat(${currentHall.columns}, min-content)` }}
                    >
                      {seatGrid.flat().map((seat, idx) => {
                        if (seat.status === 'allocated') {
                          return (
                            <div key={idx} className="w-28 h-28 border-2 border-black p-2 flex flex-col items-center justify-center text-center bg-blue-50/50 overflow-hidden shadow-sm">
                              <span className="text-base font-extrabold text-blue-900 mb-1">{seat.seatNumber}</span>
                              <span className="text-[11px] font-bold text-gray-800 w-full truncate px-1" title={seat.studentId?.rollNumber}>{seat.studentId?.rollNumber}</span>
                              <span className="text-[9px] font-medium uppercase text-gray-500 w-full truncate mt-1 px-1" title={seat.studentId?.branch}>{seat.studentId?.branch || 'N/A'}</span>
                            </div>
                          )
                        } else {
                          return (
                            <div key={idx} className="w-28 h-28 border border-dashed border-gray-400 flex items-center justify-center text-center bg-gray-50/50 text-gray-400 text-xs overflow-hidden">
                              Empty
                            </div>
                          )
                        }
                      })}
                    </div>
                  </div>

                  {/* Footer Note */}
                  <div className="mt-8 border-t border-gray-300 pt-4 flex justify-between items-center text-xs font-medium text-gray-600">
                    <p>* Note: Seat No 1 i.e S1 starts from the left corner of the room.</p>
                    <p>Generated by Smart Arrangement System</p>
                  </div>
                </div>
              ) : (
                <div className="bg-surface-container-lowest rounded-xl p-20 border border-white/5 flex flex-col items-center justify-center text-center opacity-40">
                  <span className="material-symbols-outlined text-6xl mb-4">event_seat</span>
                  <p className="text-sm">Select an exam and hall to view the seating grid.</p>
                </div>
              )}

              {/* Actions Bar */}
              {allocations.length > 0 && (
                <div className="flex items-center justify-between mt-8 pt-8 border-t border-white/5">
                  <div className="flex gap-4">
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-surface-container-lowest rounded-full border border-white/5">
                      <span className="w-2 h-2 rounded-full bg-primary"></span>
                      <span className="text-[10px] font-bold text-on-surface-variant uppercase">{allocations.length} seats allocated</span>
                    </div>
                  </div>
                  <div className="flex gap-4">
                    <button className="px-6 py-3 rounded-xl border border-outline-variant text-on-surface font-headline text-xs font-bold uppercase tracking-widest hover:bg-white/5 transition-colors">
                      Save Draft
                    </button>
                    <button className="bg-gradient-to-br from-primary to-primary-container text-on-primary font-headline text-xs font-extrabold uppercase tracking-widest px-8 py-3 rounded-xl shadow-lg shadow-primary/20 hover:scale-[1.02] transition-transform">
                      Confirm Allocation
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Secondary Data Widgets */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-8">
              <div className="bg-surface-container-low p-6 rounded-2xl border border-white/5">
                <div className="flex justify-between items-start mb-6">
                  <h4 className="font-headline font-bold text-lg">Allocation Density</h4>
                  <span className="material-symbols-outlined text-primary">query_stats</span>
                </div>
                <div className="h-3 w-full bg-surface-container-lowest rounded-full overflow-hidden flex">
                  <div className="h-full bg-primary" style={{ width: `${totalCapacity > 0 ? (totalAllocated / totalCapacity) * 100 : 0}%` }}></div>
                </div>
                <div className="mt-6 flex justify-between text-[10px] font-bold text-on-surface-variant uppercase tracking-widest">
                  <span>Allocated ({totalCapacity > 0 ? Math.round((totalAllocated / totalCapacity) * 100) : 0}%)</span>
                  <span>Available ({totalCapacity > 0 ? 100 - Math.round((totalAllocated / totalCapacity) * 100) : 100}%)</span>
                </div>
              </div>
              <div className="bg-surface-container-low p-6 rounded-2xl border border-white/5 flex flex-col sm:flex-row items-center justify-between gap-6">
                <div>
                  <h4 className="font-headline font-bold text-lg">Export Blueprint</h4>
                  <p className="text-sm text-on-surface-variant opacity-70 mb-4">Download technical seating PDF for staff.</p>
                  <button 
                    onClick={downloadGridPDF}
                    disabled={seatGrid.length === 0}
                    className="text-primary font-headline text-xs font-bold uppercase tracking-widest flex items-center gap-2 group disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Download Grid PDF
                    <span className="material-symbols-outlined group-hover:translate-x-1 transition-transform">download</span>
                  </button>
                  <a href="/reports" className="text-tertiary font-headline text-xs font-bold uppercase tracking-widest flex items-center gap-2 group mt-3">
                    View List Report
                    <span className="material-symbols-outlined group-hover:translate-x-1 transition-transform">arrow_forward</span>
                  </a>
                </div>
                <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-primary text-3xl">grid_view</span>
                </div>
              </div>
            </div>
          </div>
        </div>
        </div>
      </main>
    </div>
  )
}

