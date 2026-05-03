import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import API from '../api'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()
  const { login } = useAuth()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const res = await API.post('/auth/login', { email, password })
      login(res.data.token, res.data.admin)
      navigate('/')
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-surface flex items-center justify-center">
      <div className="w-full max-w-md">
        <div className="flex items-center gap-3 justify-center mb-12">
          <div className="w-12 h-12 rounded-xl premium-gradient flex items-center justify-center shadow-lg shadow-primary/20">
            <span className="material-symbols-outlined text-on-primary" style={{ fontVariationSettings: "'FILL' 1" }}>auto_awesome</span>
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-blue-100 font-headline">Smart Arrangement</h1>
            <p className="text-[10px] uppercase tracking-[0.2em] text-blue-400/70 font-semibold">System</p>
          </div>
        </div>

        <div className="glass-card rounded-xl p-8">
          <h2 className="font-headline text-2xl font-extrabold text-on-surface mb-2">Sign In</h2>
          <p className="text-on-surface-variant text-sm mb-8">Access the smart arrangement console.</p>

          {error && (
            <div className="mb-6 p-4 rounded-lg bg-error-container/20 border border-error/20 text-error text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <label className="font-label text-[10px] font-bold uppercase tracking-widest text-outline">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full bg-surface-container-lowest border-none rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-primary/50 transition-all text-on-surface placeholder:text-outline-variant"
                placeholder="admin@sas.io"
              />
            </div>
            <div className="space-y-2">
              <label className="font-label text-[10px] font-bold uppercase tracking-widest text-outline">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full bg-surface-container-lowest border-none rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-primary/50 transition-all text-on-surface placeholder:text-outline-variant"
                placeholder="Enter password"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full premium-gradient text-on-primary px-8 py-3 rounded-xl font-headline text-sm font-extrabold uppercase tracking-widest shadow-lg shadow-primary/20 hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-50"
            >
              {loading ? 'Authenticating...' : 'Access Console'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
