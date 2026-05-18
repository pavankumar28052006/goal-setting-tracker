import { useState, useEffect } from 'react'
import { getCyclesApi, createCycleApi, activateCycleApi, getAdminDashboardApi } from '../../api/client'
import { CalendarRange, Plus, Check, Activity, Target, AlertCircle } from 'lucide-react'
import toast from 'react-hot-toast'
import { format } from 'date-fns'

function DashboardStat({ label, value, color = 'brand', sub }) {
  const colors = {
    brand: 'text-brand-400',
    emerald: 'text-emerald-400',
    amber: 'text-amber-400',
    rose: 'text-rose-400',
    slate: 'text-slate-400',
  }
  return (
    <div className="card p-4">
      <p className={`text-3xl font-bold ${colors[color]}`}>{value}</p>
      <p className="text-xs text-slate-500 mt-1">{label}</p>
      {sub && <p className="text-[11px] text-slate-600 mt-0.5">{sub}</p>}
    </div>
  )
}

export default function CycleManagement() {
  const [cycles, setCycles] = useState([])
  const [dashboard, setDashboard] = useState(null)
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState({
    name: 'FY 2027',
    year: 2027,
    goal_setting_deadline: '',
    quarters: [
      { name: 'Q1', window_start: '', window_end: '' },
      { name: 'Q2', window_start: '', window_end: '' },
      { name: 'Q3', window_start: '', window_end: '' },
      { name: 'Q4', window_start: '', window_end: '' },
    ],
  })

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    setLoading(true)
    try {
      const [cyclesRes, dashRes] = await Promise.all([
        getCyclesApi(),
        getAdminDashboardApi(),
      ])
      setCycles(cyclesRes.data)
      setDashboard(dashRes.data)
    } catch {
      toast.error('Failed to load data')
    } finally {
      setLoading(false)
    }
  }

  const handleCreate = async (e) => {
    e.preventDefault()
    setCreating(true)
    try {
      const payload = {
        name: form.name,
        year: Number(form.year),
        goal_setting_deadline: new Date(form.goal_setting_deadline).toISOString(),
        quarters: form.quarters.map(q => ({
          name: q.name,
          window_start: new Date(q.window_start).toISOString(),
          window_end: new Date(q.window_end).toISOString(),
        })),
      }
      await createCycleApi(payload)
      toast.success(`Cycle '${form.name}' created and activated.`)
      setShowForm(false)
      fetchData()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to create cycle')
    } finally {
      setCreating(false)
    }
  }

  const handleActivate = async (cycleId) => {
    try {
      await activateCycleApi(cycleId)
      toast.success('Cycle activated.')
      fetchData()
    } catch {
      toast.error('Failed to activate cycle')
    }
  }

  const setQuarter = (i, key, value) => {
    setForm(prev => ({
      ...prev,
      quarters: prev.quarters.map((q, idx) => idx === i ? { ...q, [key]: value } : q),
    }))
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="skeleton h-8 w-48 rounded-xl" />
        <div className="grid grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => <div key={i} className="skeleton h-20 rounded-2xl" />)}
        </div>
        <div className="skeleton h-48 rounded-2xl" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl font-bold text-white">Goal Cycles</h1>
          <p className="text-sm text-slate-400 mt-0.5">Manage fiscal years, check-in windows, and deadlines.</p>
        </div>
        <button onClick={() => setShowForm(!showForm)} className="btn-primary">
          <Plus size={16} />
          New Cycle
        </button>
      </div>

      {/* Dashboard stats */}
      {dashboard && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <DashboardStat label="Total Employees" value={dashboard.total_employees} color="brand" />
          <DashboardStat label="Approved Goals" value={dashboard.goal_breakdown.approved} color="emerald" />
          <DashboardStat label="Pending Review" value={dashboard.goal_breakdown.pending} color="amber" />
          <DashboardStat label="At Risk Goals" value={dashboard.health_distribution.at_risk} color="rose" sub="Health score < 50" />
        </div>
      )}

      {/* Health distribution */}
      {dashboard && (
        <div className="card p-5">
          <h2 className="section-title mb-4">Goal Health Distribution</h2>
          <div className="grid grid-cols-3 gap-4">
            {[
              { label: 'Healthy (75+)', value: dashboard.health_distribution.healthy, color: 'emerald', bar: 'bg-emerald-500' },
              { label: 'Moderate (50–74)', value: dashboard.health_distribution.moderate, color: 'amber', bar: 'bg-amber-500' },
              { label: 'At Risk (<50)', value: dashboard.health_distribution.at_risk, color: 'rose', bar: 'bg-rose-500' },
            ].map(({ label, value, bar }) => {
              const total = dashboard.health_distribution.healthy + dashboard.health_distribution.moderate + dashboard.health_distribution.at_risk
              const pct = total > 0 ? Math.round((value / total) * 100) : 0
              return (
                <div key={label} className="text-center">
                  <div className="text-2xl font-bold text-white mb-1">{value}</div>
                  <div className="progress-bar h-2 mb-1">
                    <div className={`progress-fill ${bar}`} style={{ width: `${pct}%` }} />
                  </div>
                  <p className="text-xs text-slate-500">{label}</p>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* New cycle form */}
      {showForm && (
        <form onSubmit={handleCreate} className="card p-6 space-y-5 animate-slide-up">
          <h2 className="section-title">Create New Cycle</h2>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Cycle Name</label>
              <input className="input" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} />
            </div>
            <div>
              <label className="label">Year</label>
              <input type="number" className="input" value={form.year} onChange={e => setForm(p => ({ ...p, year: e.target.value }))} />
            </div>
          </div>
          <div>
            <label className="label">Goal Setting Deadline</label>
            <input type="datetime-local" className="input" value={form.goal_setting_deadline} onChange={e => setForm(p => ({ ...p, goal_setting_deadline: e.target.value }))} />
          </div>
          <div className="space-y-3">
            <label className="label">Quarterly Check-in Windows</label>
            {form.quarters.map((q, i) => (
              <div key={q.name} className="grid grid-cols-3 gap-3 items-center bg-navy-800 rounded-xl p-3">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-lg bg-brand-500/20 flex items-center justify-center">
                    <span className="text-[10px] font-bold text-brand-400">{q.name}</span>
                  </div>
                  <span className="text-sm text-slate-300 font-medium">{q.name} Window</span>
                </div>
                <div>
                  <input type="date" className="input text-xs py-1.5" value={q.window_start} onChange={e => setQuarter(i, 'window_start', e.target.value)} placeholder="Start" />
                </div>
                <div>
                  <input type="date" className="input text-xs py-1.5" value={q.window_end} onChange={e => setQuarter(i, 'window_end', e.target.value)} placeholder="End" />
                </div>
              </div>
            ))}
          </div>
          <div className="flex gap-3">
            <button type="submit" disabled={creating} className="btn-primary">
              {creating ? <div className="w-4 h-4 border border-white/30 border-t-white rounded-full animate-spin" /> : 'Create & Activate'}
            </button>
            <button type="button" onClick={() => setShowForm(false)} className="btn-secondary">Cancel</button>
          </div>
        </form>
      )}

      {/* Existing cycles */}
      <div className="space-y-3">
        <h2 className="section-title">All Cycles</h2>
        {cycles.length === 0 ? (
          <div className="card p-8 text-center text-slate-500">No cycles found. Create one above.</div>
        ) : (
          cycles.map(cycle => (
            <div key={cycle.id} className={`card p-5 ${cycle.active ? 'border-emerald-500/30 bg-emerald-500/5' : ''}`}>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-3">
                  <CalendarRange size={18} className={cycle.active ? 'text-emerald-400' : 'text-slate-500'} />
                  <div>
                    <p className="text-sm font-semibold text-white">{cycle.name}</p>
                    <p className="text-xs text-slate-500">FY {cycle.year}</p>
                  </div>
                  {cycle.active && <span className="badge-emerald">Active</span>}
                </div>
                {!cycle.active && (
                  <button onClick={() => handleActivate(cycle.id)} className="btn-secondary btn-sm">
                    <Check size={13} /> Activate
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {cycle.quarters?.map(q => (
                  <div key={q.name} className="bg-navy-800 rounded-xl p-2.5">
                    <p className="text-[10px] text-slate-500 mb-0.5">{q.name} Window</p>
                    <p className="text-xs text-slate-300 font-medium">
                      {q.window_start ? format(new Date(q.window_start), 'dd MMM') : '—'}
                      {' – '}
                      {q.window_end ? format(new Date(q.window_end), 'dd MMM') : '—'}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
