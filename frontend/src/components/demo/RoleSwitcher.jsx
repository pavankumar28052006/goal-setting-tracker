import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { useDemo } from '../../contexts/DemoContext'
import { loginApi } from '../../api/client'
import { ChevronUp, ChevronDown, Zap } from 'lucide-react'
import toast from 'react-hot-toast'

const colorMap = {
  brand: {
    bg: 'bg-brand-500/20 hover:bg-brand-500/30 border-brand-500/40',
    text: 'text-brand-300',
    dot: 'bg-brand-500',
  },
  emerald: {
    bg: 'bg-emerald-500/20 hover:bg-emerald-500/30 border-emerald-500/40',
    text: 'text-emerald-400',
    dot: 'bg-emerald-500',
  },
  amber: {
    bg: 'bg-amber-500/20 hover:bg-amber-500/30 border-amber-500/40',
    text: 'text-amber-400',
    dot: 'bg-amber-500',
  },
}

export default function RoleSwitcher() {
  const { isDemoMode, demoPersonas } = useDemo()
  const { user, switchToDemo } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [switching, setSwitching] = useState(null)

  if (!isDemoMode) return null

  const handleSwitch = async (persona) => {
    if (switching) return
    setSwitching(persona.email)
    try {
      const res = await loginApi(persona.email, persona.password)
      const { access_token, user: userData } = res.data
      switchToDemo(access_token, userData)
      
      // Navigate to the right home for this role
      const homeRoute = userData.role === 'employee' ? '/dashboard'
        : userData.role === 'manager' ? '/team'
        : '/admin/cycles'
      
      navigate(homeRoute)
      toast.success(`Switched to ${persona.label} (${persona.sublabel})`)
      setOpen(false)
    } catch (err) {
      toast.error('Switch failed — is the backend running?')
    } finally {
      setSwitching(null)
    }
  }

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-2">
      {/* Persona buttons */}
      {open && (
        <div className="flex flex-col gap-2 animate-slide-up">
          {demoPersonas.map((persona) => {
            const c = colorMap[persona.color]
            const isCurrent = user?.email === persona.email
            const isLoading = switching === persona.email
            return (
              <button
                key={persona.email}
                onClick={() => !isCurrent && handleSwitch(persona)}
                disabled={isCurrent || !!switching}
                className={`flex items-center gap-3 px-4 py-2.5 rounded-xl border text-sm font-medium transition-all ${c.bg} ${c.text} ${isCurrent ? 'opacity-60 cursor-default' : 'cursor-pointer'}`}
              >
                <div className="w-7 h-7 rounded-full bg-navy-700 border border-navy-500 flex items-center justify-center flex-shrink-0">
                  {isLoading
                    ? <div className="w-3 h-3 border border-current border-t-transparent rounded-full animate-spin" />
                    : <span className="text-[10px] font-bold">{persona.initials}</span>
                  }
                </div>
                <div className="text-left">
                  <div className="font-semibold leading-none">{persona.label}</div>
                  <div className="text-[10px] opacity-70 mt-0.5">{persona.sublabel}</div>
                </div>
                {isCurrent && (
                  <div className={`w-1.5 h-1.5 rounded-full ${c.dot} ml-auto`} />
                )}
              </button>
            )
          })}
        </div>
      )}

      {/* Toggle button */}
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-navy-700 border border-brand-500/40 text-brand-300 text-sm font-medium shadow-card-hover hover:bg-navy-600 transition-all animate-pulse-glow"
      >
        <Zap size={14} className="text-brand-400" fill="currentColor" />
        <span>Demo Mode</span>
        {open ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
      </button>
    </div>
  )
}
