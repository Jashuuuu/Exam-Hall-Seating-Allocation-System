import { NavLink } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

const navItems = [
  { to: '/', icon: 'dashboard', label: 'Dashboard' },
  { to: '/upload', icon: 'cloud_upload', label: 'Upload' },
  { to: '/halls', icon: 'meeting_room', label: 'Halls' },
  { to: '/allocation', icon: 'event_seat', label: 'Allocation' },
  { to: '/reports', icon: 'description', label: 'Reports' },
  { to: '/seating-layout', icon: 'grid_view', label: 'Hall View' },
]

export default function Sidebar() {
  const { admin, logout } = useAuth()

  return (
    <aside className="fixed left-0 top-0 h-full z-50 h-screen w-64 border-r border-white/5 bg-slate-900/60 backdrop-blur-xl shadow-2xl shadow-blue-950/50 flex flex-col">
      <div className="p-8">
        <div className="flex items-center gap-3 mb-12">
          <div className="w-10 h-10 rounded-xl premium-gradient flex items-center justify-center shadow-lg shadow-primary/20">
            <span className="material-symbols-outlined text-on-primary" style={{ fontVariationSettings: "'FILL' 1" }}>auto_awesome</span>
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-blue-100 font-headline">Smart Arrangement</h1>
            <p className="text-[10px] uppercase tracking-[0.2em] text-blue-400/70 font-semibold">System</p>
          </div>
        </div>
        <nav className="space-y-2">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-3 rounded-r-lg font-headline text-sm font-medium tracking-wide transition-all duration-300 ${
                  isActive
                    ? 'bg-blue-500/10 text-blue-300 border-l-2 border-blue-500'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-white/5'
                }`
              }
            >
              <span className="material-symbols-outlined">{item.icon}</span>
              {item.label}
            </NavLink>
          ))}
        </nav>
      </div>
      <div className="mt-auto p-8 border-t border-white/5">
        <div className="flex items-center gap-4 mb-8">
          <div className="w-10 h-10 rounded-full bg-surface-container-high flex items-center justify-center border border-primary/20">
            <span className="material-symbols-outlined text-primary">person</span>
          </div>
          <div>
            <p className="text-sm font-bold text-blue-100">{admin?.name || 'Admin'}</p>
            <p className="text-xs text-blue-400/60">System Administrator</p>
          </div>
        </div>
        <button
          onClick={logout}
          className="flex items-center gap-3 text-slate-400 hover:text-slate-100 hover:bg-white/5 px-4 py-3 transition-all duration-300 font-headline text-sm font-medium tracking-wide w-full"
        >
          <span className="material-symbols-outlined">logout</span>
          Logout
        </button>
      </div>
    </aside>
  )
}
