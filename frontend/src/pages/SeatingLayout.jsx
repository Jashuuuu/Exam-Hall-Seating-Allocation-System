import { useState, useEffect, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import API from '../api'
import Sidebar from '../components/Sidebar'
import TopNav from '../components/TopNav'

export default function SeatingLayout() {
  const [searchParams] = useSearchParams()
  const [exams, setExams] = useState([])
  const [halls, setHalls] = useState([])
  const [selectedExam, setSelectedExam] = useState(searchParams.get('exam') || '')
  const [selectedHall, setSelectedHall] = useState(searchParams.get('hall') || '')
  const [allocations, setAllocations] = useState([])
  const [loading, setLoading] = useState(false)
  const [currentHallData, setCurrentHallData] = useState(null)
  
  // Search and Filter State
  const [searchTerm, setSearchTerm] = useState('')
  const [filterBranch, setFilterBranch] = useState('')

  useEffect(() => {
    fetchInitialData()
  }, [])

  useEffect(() => {
    if (selectedExam && selectedHall) {
      fetchLayout()
    } else {
      setAllocations([])
      setCurrentHallData(null)
    }
    // Reset search/filter when selection changes
    setSearchTerm('')
    setFilterBranch('')
  }, [selectedExam, selectedHall])

  const fetchInitialData = async () => {
    try {
      const [exRes, hlRes] = await Promise.all([
        API.get('/exams'),
        API.get('/halls')
      ])
      setExams(exRes.data)
      setHalls(hlRes.data)
    } catch (err) {
      console.error('Fetch error:', err)
    }
  }

  const fetchLayout = async () => {
    setLoading(true)
    try {
      const res = await API.get(`/seating/exam/${selectedExam}/hall/${selectedHall}`)
      setAllocations(res.data)
      const hall = halls.find(h => h._id === selectedHall)
      setCurrentHallData(hall)
    } catch (err) {
      console.error('Layout fetch error:', err)
    } finally {
      setLoading(false)
    }
  }

  // Derive unique branches from allocations
  const availableBranches = useMemo(() => {
    const branches = allocations.map(a => a.studentId?.branch).filter(Boolean)
    return [...new Set(branches)].sort()
  }, [allocations])

  const getColLabel = (index) => {
    let label = ''
    while (index >= 0) {
      label = String.fromCharCode((index % 26) + 65) + label
      index = Math.floor(index / 26) - 1
    }
    return label
  }

  const handlePrint = () => {
    window.print()
  }

  const renderGrid = () => {
    if (!currentHallData) return null

    const { rows, columns } = currentHallData
    const grid = []

    for (let r = 0; r < rows; r++) {
      const rowArr = []
      for (let c = 0; c < columns; c++) {
        const allocation = allocations.find(a => a.row === r && a.column === c)
        rowArr.push(allocation)
      }
      grid.push(rowArr)
    }

    return (
      <div className="overflow-x-auto pb-8 print:overflow-visible">
        <div 
          className="inline-grid gap-4 p-6 bg-surface-container-lowest rounded-3xl border border-outline-variant/10 shadow-inner print:shadow-none print:border-none print:p-0"
          style={{ 
            gridTemplateColumns: `repeat(${columns}, minmax(140px, 1fr))`,
            minWidth: 'max-content'
          }}
        >
          {grid.map((row, rIdx) => (
            row.map((seat, cIdx) => {
              const label = `${getColLabel(cIdx)}${rIdx + 1}`
              const isOccupied = !!seat
              
              // Search & Filter Matching logic
              const sTerm = searchTerm.toLowerCase()
              const isMatch = isOccupied && sTerm && (
                seat.studentId?.name?.toLowerCase().includes(sTerm) || 
                seat.studentId?.rollNumber?.toLowerCase().includes(sTerm)
              )
              
              const isBranchMatch = !filterBranch || (isOccupied && seat.studentId?.branch === filterBranch)
              const isGhosted = isOccupied && filterBranch && !isBranchMatch && !isMatch

              return (
                <div 
                  key={`${rIdx}-${cIdx}`}
                  className={`relative flex flex-col p-4 rounded-xl border-2 transition-all duration-500 ${
                    isOccupied 
                      ? isMatch 
                        ? 'bg-primary border-primary shadow-[0_0_20px_rgba(103,80,164,0.4)] animate-pulse-subtle z-20 scale-105' 
                        : isGhosted 
                          ? 'bg-surface-container-high/20 border-outline-variant/10 opacity-20 grayscale scale-95 blur-[0.5px]' 
                          : 'bg-primary/5 border-primary/20 shadow-sm'
                      : 'bg-surface-container-high/30 border-dashed border-outline-variant/30 opacity-50'
                  } group hover:z-20`}
                >
                  <span className={`absolute top-2 right-2 text-[8px] font-black uppercase tracking-tighter ${isMatch ? 'text-on-primary/60' : 'text-on-surface-variant/40'}`}>
                    {label}
                  </span>

                  {isOccupied ? (
                    <>
                      <div className="mb-2">
                        <p className={`text-[10px] font-bold uppercase tracking-widest truncate ${isMatch ? 'text-on-primary/70' : 'text-primary'}`}>
                          {seat.studentId?.branch || 'N/A'}
                        </p>
                        <p className={`font-headline font-black text-sm truncate leading-tight ${isMatch ? 'text-on-primary' : 'text-on-surface'}`}>
                          {seat.studentId?.name}
                        </p>
                      </div>
                      <div className={`mt-auto pt-2 border-t ${isMatch ? 'border-on-primary/20' : 'border-primary/10'}`}>
                        <p className={`font-mono text-[10px] ${isMatch ? 'text-on-primary/80' : 'text-on-surface-variant/80'}`}>
                          {seat.studentId?.rollNumber}
                        </p>
                      </div>
                    </>
                  ) : (
                    <div className="flex flex-col items-center justify-center h-full py-4 opacity-20">
                      <span className="material-symbols-outlined text-xl mb-1">person_off</span>
                      <span className="text-[10px] font-bold uppercase tracking-widest">Empty</span>
                    </div>
                  )}
                </div>
              )
            })
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-surface overflow-x-hidden print:bg-white">
      <div className="print:hidden">
        <Sidebar />
      </div>
      
      <main className="ml-64 p-8 min-h-[calc(100vh-64px)] bg-surface text-on-surface print:ml-0 print:p-0">
        <div className="print:hidden">
          <TopNav />
        </div>

        <div className="max-w-7xl mx-auto">
          {/* Controls Area */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8 print:hidden">
            <div className="space-y-2">
              <h2 className="font-headline text-4xl font-extrabold tracking-tight text-primary-fixed">Hall Layout Visualizer</h2>
              <p className="text-on-surface-variant text-lg">Locate students and filter branches with ease.</p>
            </div>
            
            <div className="flex flex-wrap gap-4 bg-surface-container-low p-4 rounded-2xl border border-outline-variant/10">
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase tracking-widest text-on-surface-variant ml-2">Exam Schedule</label>
                <select 
                  value={selectedExam}
                  onChange={(e) => setSelectedExam(e.target.value)}
                  className="bg-surface-container-lowest border-none rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-primary/50 text-on-surface min-w-[220px]"
                >
                  <option value="">Select Exam</option>
                  {exams.map(e => (
                    <option key={e._id} value={e._id}>{e.examName} ({e.subject})</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase tracking-widest text-on-surface-variant ml-2">Examination Hall</label>
                <select 
                  value={selectedHall}
                  onChange={(e) => setSelectedHall(e.target.value)}
                  className="bg-surface-container-lowest border-none rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-primary/50 text-on-surface min-w-[200px]"
                >
                  <option value="">Select Hall</option>
                  {halls.map(h => (
                    <option key={h._id} value={h._id}>{h.hallName}</option>
                  ))}
                </select>
              </div>

              {allocations.length > 0 && (
                <button 
                  onClick={handlePrint}
                  className="self-end bg-surface-container-high text-on-surface px-6 py-3 rounded-xl font-headline text-xs font-bold uppercase tracking-widest hover:bg-surface-bright transition-all border border-outline-variant/20 flex items-center gap-2"
                >
                  <span className="material-symbols-outlined text-sm">print</span>
                  Print
                </button>
              )}
            </div>
          </div>

          {/* Search & Filter Toolbar */}
          {allocations.length > 0 && (
            <div className="flex flex-wrap items-center gap-4 mb-12 animate-in fade-in slide-in-from-top-4 duration-700 print:hidden">
              <div className="flex-1 min-w-[300px] relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 material-symbols-outlined text-primary/60">person_search</span>
                <input 
                  type="text"
                  placeholder="Locate Student by Name or Roll Number..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full bg-surface-container-low border border-outline-variant/10 rounded-2xl pl-12 pr-12 py-4 text-sm focus:ring-2 focus:ring-primary/50 focus:bg-surface transition-all"
                />
                {searchTerm && (
                  <button 
                    onClick={() => setSearchTerm('')}
                    className="absolute right-4 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center rounded-full bg-outline-variant/20 hover:bg-outline-variant/40 transition-colors"
                  >
                    <span className="material-symbols-outlined text-xs">close</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 bg-surface-container-low p-1.5 rounded-2xl border border-outline-variant/10">
                <div className="flex items-center gap-2 px-3 py-2 text-[10px] font-bold uppercase tracking-widest text-on-surface-variant/60">
                  <span className="material-symbols-outlined text-sm">filter_list</span>
                  Branch:
                </div>
                <div className="flex gap-1 overflow-x-auto max-w-[400px] no-scrollbar pr-2">
                  <button 
                    onClick={() => setFilterBranch('')}
                    className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${
                      filterBranch === '' ? 'bg-primary text-on-primary shadow-lg shadow-primary/20' : 'bg-surface hover:bg-surface-container-high text-on-surface-variant'
                    }`}
                  >
                    All
                  </button>
                  {availableBranches.map(branch => (
                    <button 
                      key={branch}
                      onClick={() => setFilterBranch(branch)}
                      className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap ${
                        filterBranch === branch ? 'bg-primary text-on-primary shadow-lg shadow-primary/20' : 'bg-surface hover:bg-surface-container-high text-on-surface-variant'
                      }`}
                    >
                      {branch}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {(!selectedExam || !selectedHall) ? (
            <div className="flex flex-col items-center justify-center py-32 opacity-30 select-none">
              <div className="w-24 h-24 rounded-full bg-surface-container-highest flex items-center justify-center mb-6">
                <span className="material-symbols-outlined text-5xl">grid_view</span>
              </div>
              <h3 className="font-headline text-2xl font-bold mb-2">Configure Selection</h3>
              <p className="text-sm">Choose an exam and hall to visualize the seating configuration.</p>
            </div>
          ) : loading ? (
            <div className="flex flex-col items-center justify-center py-32">
              <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mb-4"></div>
              <p className="text-sm font-bold uppercase tracking-widest text-primary">Synthesizing Layout...</p>
            </div>
          ) : (
            <div className="space-y-8 print:space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-surface-container-low p-6 rounded-2xl border border-outline-variant/10">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-on-surface-variant mb-1">Current Hall</p>
                  <h5 className="font-headline text-xl font-bold">{currentHallData?.hallName}</h5>
                  <p className="text-xs text-on-surface-variant">{currentHallData?.capacity} Max Capacity • {currentHallData?.rows} Rows • {currentHallData?.columns} Columns</p>
                </div>
                <div className="bg-surface-container-low p-6 rounded-2xl border border-outline-variant/10">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-on-surface-variant mb-1">Allocated Strength</p>
                  <h5 className="font-headline text-xl font-bold text-primary">{allocations.length} Students</h5>
                  <p className="text-xs text-on-surface-variant">
                    {searchTerm ? `Highlighting matches for "${searchTerm}"` : filterBranch ? `Showing ${allocations.filter(a => a.studentId?.branch === filterBranch).length} from ${filterBranch}` : 'Layout fully operational'}
                  </p>
                </div>
                <div className="bg-surface-container-low p-6 rounded-2xl border border-outline-variant/10">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-on-surface-variant mb-1">Seating Logic</p>
                  <h5 className="font-headline text-xl font-bold text-tertiary">Column-First</h5>
                  <p className="text-xs text-on-surface-variant">Coordinate: {getColLabel(0)}1 to {getColLabel(currentHallData?.columns - 1)}{currentHallData?.rows}</p>
                </div>
              </div>

              <div className="print:block">
                <div className="hidden print:block mb-8 border-b-2 border-black pb-4">
                  <h1 className="text-3xl font-bold mb-1">Seating Layout: {currentHallData?.hallName}</h1>
                  <p className="text-sm">Exam: {exams.find(e => e._id === selectedExam)?.examName} • Date: {new Date(exams.find(e => e._id === selectedExam)?.examDate).toLocaleDateString()}</p>
                </div>
                {renderGrid()}
              </div>
            </div>
          )}
        </div>
      </main>

      <style jsx global>{`
        @keyframes pulse-subtle {
          0%, 100% { opacity: 1; transform: scale(1.05); }
          50% { opacity: 0.85; transform: scale(1.02); }
        }
        .animate-pulse-subtle {
          animation: pulse-subtle 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
        }
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
        @media print {
          body { background-color: white !important; }
          .CustomGrid { border: 1px solid #ddd; }
          .custom-scrollbar::-webkit-scrollbar { display: none; }
          @page { size: landscape; margin: 1cm; }
        }
      `}</style>
    </div>
  )
}
