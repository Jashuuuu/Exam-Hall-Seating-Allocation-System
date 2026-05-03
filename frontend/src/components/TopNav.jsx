import { useNavigate } from 'react-router-dom'

export default function TopNav() {
  const navigate = useNavigate()

  return (
    <header className="flex items-center justify-between px-8 sticky top-0 z-40 w-full h-16 bg-slate-950/40 backdrop-blur-lg">
      <div className="flex items-center gap-6 flex-1">
        <div className="relative w-96">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-sm">search</span>
          <input
            className="w-full bg-surface-container-lowest border-none rounded-full py-2 pl-10 pr-4 text-xs font-medium text-on-surface placeholder:text-slate-600 focus:ring-1 focus:ring-primary/30 transition-all"
            placeholder="Quick search for allocations..."
            type="text"
          />
        </div>
      </div>
      <div className="flex items-center gap-6">
        <div className="flex items-center gap-4">
          <button className="text-slate-400 hover:text-blue-200 transition-colors opacity-80 hover:opacity-100 relative">
            <span className="material-symbols-outlined">notifications</span>
            <span className="absolute top-0 right-0 w-2 h-2 bg-primary rounded-full"></span>
          </button>
          <button className="text-slate-400 hover:text-blue-200 transition-colors opacity-80 hover:opacity-100">
            <span className="material-symbols-outlined">settings</span>
          </button>
        </div>
        <button
          onClick={() => navigate('/allocation')}
          className="premium-gradient text-on-primary px-5 py-2 rounded-full font-headline text-[11px] font-extrabold uppercase tracking-widest shadow-lg shadow-primary/20 hover:scale-105 active:scale-95 transition-all"
        >
          New Allocation
        </button>
      </div>
    </header>
  )
}
