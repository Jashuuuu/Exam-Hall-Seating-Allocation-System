import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import API from '../api'
import Sidebar from '../components/Sidebar'
import TopNav from '../components/TopNav'

export default function AdminDashboard() {
  const navigate = useNavigate()
  const [stats, setStats] = useState({ 
    students: 0, 
    halls: 0, 
    exams: 0, 
    allocations: 0,
    totalCapacity: 0 
  })
  const [activities, setActivities] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchDashboardData()
  }, [])

  const fetchDashboardData = async () => {
    try {
      const [studentsRes, hallsRes, examsRes, allocationsRes] = await Promise.all([
        API.get('/students'),
        API.get('/halls'),
        API.get('/exams'),
        API.get('/seating'),
      ])
      
      const totalCapacity = hallsRes.data.reduce((acc, hall) => acc + (hall.capacity || 0), 0)
      
      setStats({
        students: studentsRes.data.length || 0,
        halls: hallsRes.data.length || 0,
        exams: examsRes.data.length || 0,
        allocations: allocationsRes.data.length || 0,
        totalCapacity
      })
      setActivities(examsRes.data.slice(0, 5))
    } catch (err) {
      console.error('Dashboard fetch error:', err)
    } finally {
      setLoading(false)
    }
  }

  const utilizationPercentage = stats.totalCapacity > 0 
    ? Math.round((stats.students / stats.totalCapacity) * 100) 
    : 0
  
  const syncProgress = stats.students > 0 
    ? Math.round((stats.allocations / stats.students) * 100) 
    : 0

  // SVG Circle calculations
  const radius = 58
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (utilizationPercentage / 100) * circumference

  return (
    <div className="min-h-screen bg-surface overflow-x-hidden">
      <Sidebar />
      <main className="lg:ml-64 min-h-screen bg-surface flex flex-col transition-all duration-300">
        <TopNav />
        <div className="max-w-7xl mx-auto px-6 py-6 w-full">
          {/* Welcome Header */}
          <div className="flex justify-between items-center mb-10">
            <div>
              <p className="font-label text-[10px] uppercase tracking-[0.3em] text-primary mb-1">Operational Overview</p>
              <h2 className="font-headline text-4xl font-extrabold text-on-surface tracking-tight">System Dashboard</h2>
            </div>
            <div className="flex gap-3">
              <button 
                onClick={() => navigate('/upload')}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-surface-container-high text-on-surface-variant hover:bg-surface-bright transition-all font-bold text-xs shadow-sm border border-outline-variant/10"
              >
                <span className="material-symbols-outlined text-[20px]">cloud_upload</span>
                Upload Data
              </button>
              <button 
                onClick={() => navigate('/allocation')}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-on-primary shadow-lg shadow-primary/20 hover:scale-[1.02] active:scale-95 transition-all font-bold text-xs uppercase tracking-widest"
              >
                <span className="material-symbols-outlined text-[20px]">auto_awesome</span>
                Generate Seating
              </button>
            </div>
          </div>

          {/* Bento Grid Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-10">
            {/* Card 1: Total Students */}
            <div className="bg-surface-container-low rounded-2xl p-6 border border-outline-variant/10 shadow-sm relative overflow-hidden group hover:shadow-md transition-all">
              <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-primary/5 rounded-full blur-2xl group-hover:bg-primary/10 transition-colors"></div>
              <div className="flex justify-between items-start mb-6">
                <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
                  <span className="material-symbols-outlined text-primary text-2xl">group</span>
                </div>
                <span className="text-[10px] font-black tracking-widest uppercase text-tertiary-fixed-dim bg-tertiary-container/20 px-2.5 py-1 rounded-full">Active</span>
              </div>
              <h3 className="font-label text-[11px] uppercase tracking-widest text-on-surface-variant mb-1 font-bold">Total Students</h3>
              <p className="font-headline text-3xl font-black text-on-surface">{stats.students.toLocaleString()}</p>
            </div>

            {/* Card 2: Total Halls */}
            <div className="bg-surface-container-low rounded-2xl p-6 border border-outline-variant/10 shadow-sm relative overflow-hidden group hover:shadow-md transition-all">
              <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-tertiary/5 rounded-full blur-2xl group-hover:bg-tertiary/10 transition-colors"></div>
              <div className="flex justify-between items-start mb-6">
                <div className="w-12 h-12 rounded-xl bg-tertiary/10 flex items-center justify-center">
                  <span className="material-symbols-outlined text-tertiary text-2xl">apartment</span>
                </div>
                <span className="text-[10px] font-black tracking-widest uppercase text-on-surface-variant bg-surface-container-highest/30 px-2.5 py-1 rounded-full">Verified</span>
              </div>
              <h3 className="font-label text-[11px] uppercase tracking-widest text-on-surface-variant mb-1 font-bold">Total Halls</h3>
              <p className="font-headline text-3xl font-black text-on-surface">{stats.halls}</p>
            </div>

            {/* Card 3: Exams Scheduled */}
            <div className="bg-surface-container-low rounded-2xl p-6 border border-outline-variant/10 shadow-sm relative overflow-hidden group hover:shadow-md transition-all">
              <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-secondary-container/10 rounded-full blur-2xl group-hover:bg-secondary-container/20 transition-colors"></div>
              <div className="flex justify-between items-start mb-6">
                <div className="w-12 h-12 rounded-xl bg-secondary-container/20 flex items-center justify-center">
                  <span className="material-symbols-outlined text-on-secondary-container text-2xl">event_note</span>
                </div>
                <span className="text-[10px] font-black tracking-widest uppercase text-on-secondary-container bg-secondary-container/40 px-2.5 py-1 rounded-full">Manifested</span>
              </div>
              <h3 className="font-label text-[11px] uppercase tracking-widest text-on-surface-variant mb-1 font-bold">Exams Ready</h3>
              <p className="font-headline text-3xl font-black text-on-surface">{String(stats.exams).padStart(2, '0')}</p>
            </div>

            {/* Card 4: Allocations Done */}
            <div className="bg-surface-container-low rounded-2xl p-6 border border-outline-variant/10 shadow-sm relative overflow-hidden group hover:shadow-md transition-all">
              <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-primary-container/10 rounded-full blur-2xl group-hover:bg-primary-container/20 transition-colors"></div>
              <div className="flex justify-between items-start mb-6">
                <div className="w-12 h-12 rounded-xl bg-primary-container/30 flex items-center justify-center">
                  <span className="material-symbols-outlined text-primary-fixed text-2xl">task_alt</span>
                </div>
                <span className="text-[10px] font-black tracking-widest uppercase text-primary bg-primary-container/20 px-2.5 py-1 rounded-full">
                  {syncProgress}%
                </span>
              </div>
              <h3 className="font-label text-[11px] uppercase tracking-widest text-on-surface-variant mb-1 font-bold">Sync Progress</h3>
              <p className="font-headline text-3xl font-black text-on-surface">{stats.allocations}</p>
            </div>
          </div>

          {/* Main Activity Area */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8">
            {/* Recent Activity Panel */}
            <div className="lg:col-span-2 bg-surface-container-low rounded-2xl overflow-hidden border border-outline-variant/10 shadow-sm flex flex-col">
              <div className="p-6 border-b border-outline-variant/5 flex items-center justify-between bg-surface-container-high/20">
                <h3 className="font-headline text-lg font-bold text-on-surface">Allocation Pulse</h3>
                <button 
                  onClick={() => navigate('/reports')}
                  className="text-xs font-black uppercase tracking-widest text-primary hover:underline"
                >
                  Full Audit
                </button>
              </div>
              <div className="flex-1 p-0 overflow-y-auto no-scrollbar max-h-[400px]">
                {activities.length === 0 ? (
                  <div className="p-12 flex flex-col items-center justify-center text-center opacity-40">
                    <span className="material-symbols-outlined text-6xl mb-4">analytics</span>
                    <p className="text-sm">No exams scheduled yet. Create exams to see activity.</p>
                  </div>
                ) : (
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-surface-container-low">
                        <th className="px-6 py-4 font-label text-[10px] uppercase tracking-widest text-on-surface-variant">Exam Code</th>
                        <th className="px-6 py-4 font-label text-[10px] uppercase tracking-widest text-on-surface-variant">Subject</th>
                        <th className="px-6 py-4 font-label text-[10px] uppercase tracking-widest text-on-surface-variant">Date</th>
                        <th className="px-6 py-4 font-label text-[10px] uppercase tracking-widest text-on-surface-variant">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {activities.map((exam) => (
                        <tr key={exam._id} className="hover:bg-surface-container-highest transition-colors group">
                          <td className="px-6 py-5">
                            <div className="flex flex-col">
                              <span className="text-sm font-bold text-on-surface">{exam.examName}</span>
                            </div>
                          </td>
                          <td className="px-6 py-5 text-sm text-on-surface-variant">{exam.subject}</td>
                          <td className="px-6 py-5 text-sm text-on-surface-variant">
                            {new Date(exam.examDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                          </td>
                          <td className="px-6 py-5">
                            <span className="px-2 py-1 rounded-full text-[9px] font-bold bg-primary/10 text-primary border border-primary/20 uppercase tracking-tighter">Scheduled</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>

            {/* Sidebar Widgets */}
            <div className="space-y-8">
              {/* Quick Allocation Logic Widget */}
              <div className="glass-card rounded-xl p-6">
                <h3 className="font-headline text-md font-bold text-on-surface mb-6 flex items-center gap-2">
                  <span className="material-symbols-outlined text-primary">settings_suggest</span>
                  Allocation Rules
                </h3>
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-3 rounded-lg bg-surface-container-lowest">
                    <span className="text-xs text-on-surface-variant font-medium">Randomized Shuffle</span>
                    <div className="w-8 h-4 bg-primary rounded-full relative">
                      <div className="absolute right-0.5 top-0.5 w-3 h-3 bg-on-primary rounded-full"></div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-lg bg-surface-container-lowest">
                    <span className="text-xs text-on-surface-variant font-medium">Row-wise Fill</span>
                    <div className="w-8 h-4 bg-primary rounded-full relative">
                      <div className="absolute right-0.5 top-0.5 w-3 h-3 bg-on-primary rounded-full"></div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-lg bg-surface-container-lowest">
                    <span className="text-xs text-on-surface-variant font-medium">Capacity Overflow Check</span>
                    <div className="w-8 h-4 bg-primary rounded-full relative">
                      <div className="absolute right-0.5 top-0.5 w-3 h-3 bg-on-primary rounded-full"></div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Capacity Insight Visual */}
              <div className="glass-card rounded-xl p-6">
                <h3 className="font-headline text-md font-bold text-on-surface mb-6">Hall Utilization</h3>
                <div className="flex items-center justify-center py-4">
                  <div className="relative w-32 h-32">
                    <svg className="w-full h-full transform -rotate-90">
                      <circle className="text-surface-container-highest" cx="64" cy="64" fill="transparent" r="58" stroke="currentColor" strokeWidth="8"></circle>
                      <circle 
                        className="text-primary transition-all duration-1000 ease-out" 
                        cx="64" cy="64" 
                        fill="transparent" r="58" 
                        stroke="currentColor" 
                        strokeDasharray={circumference} 
                        strokeDashoffset={offset} 
                        strokeWidth="8"
                        strokeLinecap="round"
                      ></circle>
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-2xl font-extrabold font-headline">{utilizationPercentage}%</span>
                      <span className="text-[8px] uppercase tracking-tighter text-slate-500 font-bold">In Use</span>
                    </div>
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-4">
                  <div className="flex flex-col">
                    <span className="text-[10px] text-slate-500 uppercase font-bold">Total Capacity</span>
                    <span className="text-sm font-bold">{stats.totalCapacity}</span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[10px] text-slate-500 uppercase font-bold">Available</span>
                    <span className="text-sm font-bold text-primary">{Math.max(0, stats.totalCapacity - stats.students)}</span>
                  </div>
                </div>
              </div>


              {/* System Status */}
              <div className="p-6 rounded-xl bg-primary/5 border border-primary/10 flex items-center gap-4">
                <div className="w-2 h-2 bg-primary rounded-full animate-pulse shadow-[0_0_10px_#cabeff]"></div>
                <div>
                  <p className="text-xs font-bold text-on-surface">System Optimal</p>
                  <p className="text-[10px] text-primary/70">Database synchronized</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
