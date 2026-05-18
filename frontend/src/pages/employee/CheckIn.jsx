import { useState, useEffect } from 'react'
import { getMyGoalsApi, logCheckinApi, getActiveWindowApi } from '../../api/client'
import CountdownTimer from '../../components/shared/CountdownTimer'
import HealthScore from '../../components/shared/HealthScore'
import { CheckSquare, Lock, AlertCircle, Activity } from 'lucide-react'
import toast from 'react-hot-toast'

const QUARTERS = ['Q1', 'Q2', 'Q3', 'Q4']

const STATUS_OPTIONS = [
  { value: 'not_started', label: 'Not Started', color: 'text-slate-400' },
  { value: 'on_track', label: 'On Track', color: 'text-emerald-400' },
  { value: 'completed', label: 'Completed', color: 'text-brand-400' },
]

export default function CheckInPage() {
  const [goals, setGoals] = useState([])
  const [windowInfo, setWindowInfo] = useState(null)
  const [loading, setLoading] = useState(true)
  const [submittingGoalId, setSubmittingGoalId] = useState(null)
  const [checkinForms, setCheckinForms] = useState({}) // { goalId: { value, status, note } }

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    setLoading(true)
    try {
      const [goalsRes, windowRes] = await Promise.all([
        getMyGoalsApi(),
        getActiveWindowApi(),
      ])
      const approved = goalsRes.data.filter(g => g.status === 'approved')
      setGoals(approved)
      setWindowInfo(windowRes.data)

      // Pre-fill forms with existing actuals for the active quarter
      const activeQ = windowRes.data?.quarter
      if (activeQ) {
        const forms = {}
        for (const g of approved) {
          const existing = g.quarterly_actuals?.find(a => a.quarter === activeQ)
          forms[g.id] = {
            value: existing?.value ?? '',
            status: 'on_track',
            note: '',
          }
        }
        setCheckinForms(forms)
      }
    } catch {
      toast.error('Failed to load check-in data')
    } finally {
      setLoading(false)
    }
  }

  const setForm = (goalId, key, value) => {
    setCheckinForms(prev => ({
      ...prev,
      [goalId]: { ...prev[goalId], [key]: value }
    }))
  }

  const handleSubmit = async (goal) => {
    const form = checkinForms[goal.id]
    if (!form || form.value === '' || isNaN(form.value)) {
      toast.error('Enter an actual achievement value first.')
      return
    }

    const activeQ = windowInfo?.quarter
    if (!activeQ) {
      toast.error('No check-in window is open right now.')
      return
    }

    setSubmittingGoalId(goal.id)
    try {
      const res = await logCheckinApi({
        goal_id: goal.id,
        quarter: activeQ,
        actual_value: Number(form.value),
        status: form.status,
        note: form.note || null,
      })
      toast.success(`Check-in saved. Health Score: ${res.data.health_score}`)
      fetchData()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to save check-in')
    } finally {
      setSubmittingGoalId(null)
    }
  }

  const activeQ = windowInfo?.quarter

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="skeleton h-8 w-48 rounded-xl" />
        <div className="skeleton h-20 rounded-2xl" />
        <div className="skeleton h-48 rounded-2xl" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl font-bold text-white">Quarterly Check-in</h1>
        <p className="text-sm text-slate-400 mt-0.5">Log your actual achievements for each goal.</p>
      </div>

      {/* Window status */}
      {windowInfo?.active_window === 'checkin' ? (
        <div className="flex items-center justify-between p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30">
          <div>
            <p className="text-sm font-semibold text-emerald-400">{activeQ} Check-in Window Open</p>
            <p className="text-xs text-slate-400 mt-0.5">{windowInfo.message}</p>
          </div>
          <CountdownTimer deadline={windowInfo.deadline} label="Closes in" />
        </div>
      ) : (
        <div className="alert-warning">
          <AlertCircle size={16} className="flex-shrink-0" />
          <div>
            <strong>No check-in window is open.</strong>
            <p className="mt-0.5 text-xs">{windowInfo?.message || 'Check-in windows open in July, October, January, and March-April.'}</p>
          </div>
        </div>
      )}

      {/* Schedule reference */}
      <div className="card p-4">
        <p className="label mb-3">Check-in Schedule — FY 2026</p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {[
            { q: 'Q1', period: 'July', desc: 'Apr–Jun review' },
            { q: 'Q2', period: 'October', desc: 'Jul–Sep review' },
            { q: 'Q3', period: 'January', desc: 'Oct–Dec review' },
            { q: 'Q4', period: 'Mar–Apr', desc: 'Annual review' },
          ].map(({ q, period, desc }) => (
            <div key={q} className={`p-3 rounded-xl text-center transition-all ${activeQ === q ? 'bg-brand-500/20 border border-brand-500/40' : 'bg-navy-800'}`}>
              <p className={`text-sm font-bold ${activeQ === q ? 'text-brand-300' : 'text-slate-400'}`}>{q}</p>
              <p className={`text-xs font-medium mt-0.5 ${activeQ === q ? 'text-brand-400' : 'text-slate-500'}`}>{period}</p>
              <p className="text-[10px] text-slate-600 mt-0.5">{desc}</p>
              {activeQ === q && <div className="w-1.5 h-1.5 rounded-full bg-brand-500 mx-auto mt-1.5" />}
            </div>
          ))}
        </div>
      </div>

      {/* Goal check-in forms */}
      {goals.length === 0 ? (
        <div className="card p-12 text-center">
          <CheckSquare size={32} className="text-slate-600 mx-auto mb-3" />
          <p className="text-slate-400">No approved goals to check in on.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {goals.map((goal) => {
            const form = checkinForms[goal.id] || {}
            const existingActual = goal.quarterly_actuals?.find(a => a.quarter === activeQ)
            const isSubmitting = submittingGoalId === goal.id
            const windowOpen = windowInfo?.active_window === 'checkin'

            return (
              <div key={goal.id} className="card p-5 space-y-4">
                {/* Goal header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-slate-500 font-medium uppercase tracking-wider mb-0.5">{goal.thrust_area}</p>
                    <h3 className="text-sm font-semibold text-white">{goal.title}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">Target: {goal.target?.toLocaleString('en-IN')} · {goal.uom_type}</p>
                  </div>
                  <HealthScore score={goal.health_score} reasoning={goal.health_reasoning} size="sm" />
                </div>

                {/* Existing actuals summary */}
                {goal.quarterly_actuals?.length > 0 && (
                  <div className="flex gap-2 flex-wrap">
                    {goal.quarterly_actuals.map((a) => (
                      <div key={a.quarter} className={`px-2.5 py-1 rounded-lg text-xs font-medium ${a.quarter === activeQ ? 'bg-brand-500/20 text-brand-300' : 'bg-navy-700 text-slate-400'}`}>
                        {a.quarter}: {a.value?.toLocaleString('en-IN')}
                      </div>
                    ))}
                  </div>
                )}

                {/* Input form */}
                {windowOpen ? (
                  <div className="space-y-3 border-t border-navy-600/40 pt-4">
                    <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                      Log {activeQ} Achievement
                      {existingActual && ' (updating existing)'}
                    </p>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="label">Actual Value</label>
                        <input
                          type="number"
                          className="input"
                          value={form.value}
                          onChange={e => setForm(goal.id, 'value', e.target.value)}
                          placeholder={existingActual?.value ?? 'e.g. 1500000'}
                          step="any"
                        />
                      </div>
                      <div>
                        <label className="label">Status</label>
                        <select
                          className="select"
                          value={form.status}
                          onChange={e => setForm(goal.id, 'status', e.target.value)}
                        >
                          {STATUS_OPTIONS.map(s => (
                            <option key={s.value} value={s.value}>{s.label}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="label">Note (optional)</label>
                      <input
                        type="text"
                        className="input"
                        value={form.note}
                        onChange={e => setForm(goal.id, 'note', e.target.value)}
                        placeholder="Brief context for your manager..."
                      />
                    </div>
                    <button
                      onClick={() => handleSubmit(goal)}
                      disabled={isSubmitting}
                      className="btn-primary btn-sm"
                    >
                      {isSubmitting
                        ? <div className="w-4 h-4 border border-white/30 border-t-white rounded-full animate-spin" />
                        : <><Activity size={14} /> Save Check-in</>}
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-xs text-slate-600 border-t border-navy-600/40 pt-3">
                    <Lock size={12} />
                    Check-in window is closed. Your existing data is preserved.
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
