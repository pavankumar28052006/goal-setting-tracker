import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { Zap, Eye, EyeOff, ArrowRight, AlertCircle } from 'lucide-react'
import toast from 'react-hot-toast'

export default function LoginPage() {
  const { login, user } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // If already logged in, redirect
  if (user) {
    const route = user.role === 'employee' ? '/dashboard'
      : user.role === 'manager' ? '/team'
      : '/admin/cycles'
    navigate(route, { replace: true })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    if (!email || !password) { setError('Please fill in both fields.'); return }
    setLoading(true)
    try {
      const userData = await login(email, password)
      toast.success(`Welcome back, ${userData.name.split(' ')[0]}!`)
      const route = userData.role === 'employee' ? '/dashboard'
        : userData.role === 'manager' ? '/team'
        : '/admin/cycles'
      navigate(route)
    } catch (err) {
      setError(err.response?.data?.detail || 'Login failed. Check your credentials.')
    } finally {
      setLoading(false)
    }
  }

  const fillDemo = (email, pw) => {
    setEmail(email)
    setPassword(pw)
    setError('')
  }

  return (
    <div className="min-h-screen bg-navy-900 flex">
      {/* Left panel — branding */}
      <div className="hidden lg:flex w-1/2 bg-gradient-to-br from-navy-800 via-navy-900 to-navy-950 flex-col justify-between p-12 relative overflow-hidden">
        {/* Background decoration */}
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute -top-32 -right-32 w-96 h-96 rounded-full bg-brand-500/10 blur-3xl" />
          <div className="absolute -bottom-32 -left-32 w-96 h-96 rounded-full bg-emerald-500/10 blur-3xl" />
        </div>

        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-16">
            <div className="w-10 h-10 rounded-2xl bg-gradient-brand flex items-center justify-center shadow-glow-brand">
              <Zap size={20} className="text-white" fill="white" />
            </div>
            <div>
              <p className="font-bold text-white text-lg leading-none">AtomQuest</p>
              <p className="text-[11px] text-slate-500 mt-0.5">Goal Tracking Portal · 1.0</p>
            </div>
          </div>

          <h1 className="text-4xl font-bold text-white leading-tight mb-4">
            Goals that<br />
            <span className="text-gradient">actually get done.</span>
          </h1>
          <p className="text-slate-400 text-lg leading-relaxed max-w-sm">
            Set. Track. Achieve. Real-time health scores and quarterly check-ins — built for teams that mean it.
          </p>
        </div>

        {/* Feature bullets */}
        <div className="relative z-10 space-y-3">
          {[
            'Real-time Goal Health Scores with reasoning',
            'Manager Blind Spot detection',
            'Visual audit timeline per goal',
          ].map((feat) => (
            <div key={feat} className="flex items-center gap-3 text-sm text-slate-400">
              <div className="w-1.5 h-1.5 rounded-full bg-brand-500 flex-shrink-0" />
              {feat}
            </div>
          ))}
          <p className="text-xs text-slate-600 mt-4">Built for AtomQuest 1.0 Hackathon</p>
        </div>
      </div>

      {/* Right panel — login form */}
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="w-full max-w-md animate-fade-in">
          {/* Mobile logo */}
          <div className="flex items-center gap-2 mb-8 lg:hidden">
            <div className="w-8 h-8 rounded-xl bg-gradient-brand flex items-center justify-center">
              <Zap size={16} className="text-white" fill="white" />
            </div>
            <span className="font-bold text-white">AtomQuest</span>
          </div>

          <h2 className="text-2xl font-bold text-white mb-1">Sign in</h2>
          <p className="text-slate-400 text-sm mb-8">Enter your credentials to continue.</p>

          {/* Demo credentials */}
          <div className="mb-6 p-4 rounded-2xl bg-navy-700/60 border border-navy-600/60">
            <p className="text-xs font-semibold text-slate-400 mb-3 uppercase tracking-wider">Demo accounts</p>
            <div className="grid grid-cols-3 gap-2">
              {[
                { label: 'Priya', role: 'Employee', email: 'priya@atomquest.in', color: 'text-brand-400' },
                { label: 'Arjun', role: 'Manager', email: 'arjun@atomquest.in', color: 'text-emerald-400' },
                { label: 'Kavitha', role: 'Admin', email: 'kavitha@atomquest.in', color: 'text-amber-400' },
              ].map((d) => (
                <button
                  key={d.email}
                  onClick={() => fillDemo(d.email, 'demo123')}
                  className="flex flex-col items-center p-2.5 rounded-xl bg-navy-800 hover:bg-navy-700 border border-navy-600/60 hover:border-brand-500/40 transition-all"
                >
                  <span className={`text-xs font-bold ${d.color}`}>{d.label}</span>
                  <span className="text-[10px] text-slate-500 mt-0.5">{d.role}</span>
                </button>
              ))}
            </div>
            <p className="text-[11px] text-slate-600 mt-2.5">Password for all: <code className="text-slate-400 font-mono">demo123</code></p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="label">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => { setEmail(e.target.value); setError('') }}
                className={`input ${error ? 'input-error' : ''}`}
                placeholder="you@company.in"
                autoComplete="email"
              />
            </div>
            <div>
              <label className="label">Password</label>
              <div className="relative">
                <input
                  type={showPw ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); setError('') }}
                  className={`input pr-10 ${error ? 'input-error' : ''}`}
                  placeholder="••••••••"
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPw(!showPw)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                >
                  {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {error && (
              <div className="alert-error">
                <AlertCircle size={14} className="flex-shrink-0" />
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full justify-center py-3 text-base"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>Sign in <ArrowRight size={16} /></>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
