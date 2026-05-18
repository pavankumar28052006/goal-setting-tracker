import { useState, useEffect } from 'react'
import { getSharedGoalsApi } from '../../api/client'
import { Share2, Users, TrendingUp } from 'lucide-react'
import toast from 'react-hot-toast'

function SharedGoalCard({ sg }) {
  const [expanded, setExpanded] = useState(false)

  const progressPct = Math.min(100, Math.round(sg.progress_pct || 0))
  const barColor = progressPct >= 80 ? 'bg-emerald-500'
    : progressPct >= 50 ? 'bg-brand-500'
    : progressPct >= 25 ? 'bg-amber-500'
    : 'bg-rose-500'

  // Format target nicely (might be ₹ amounts)
  const formatVal = (v) => {
    if (v >= 10000000) return `₹${(v / 10000000).toFixed(2)}Cr`
    if (v >= 100000) return `₹${(v / 100000).toFixed(1)}L`
    if (v >= 1000) return `₹${(v / 1000).toFixed(0)}K`
    return v?.toLocaleString('en-IN')
  }

  return (
    <div className="card p-5 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs text-slate-500 font-medium uppercase tracking-wider">{sg.thrust_area}</span>
            <span className="badge-brand text-[10px]">Shared</span>
          </div>
          <h3 className="text-sm font-semibold text-white">{sg.title}</h3>
          <p className="text-xs text-slate-400 mt-0.5 leading-snug">{sg.description}</p>
        </div>
        <div className="flex items-center gap-1.5 flex-shrink-0 text-slate-500">
          <Users size={13} />
          <span className="text-xs font-medium">{sg.contributor_count}</span>
        </div>
      </div>

      {/* Aggregated progress */}
      <div className="bg-navy-800 rounded-xl p-4">
        <div className="flex items-start justify-between mb-3">
          <div>
            <p className="text-xs text-slate-500 mb-0.5">Team Achievement</p>
            <p className="text-xl font-bold text-white">{formatVal(sg.aggregated_achievement)}</p>
          </div>
          <div className="text-right">
            <p className="text-xs text-slate-500 mb-0.5">Target</p>
            <p className="text-sm font-semibold text-slate-300">{formatVal(sg.target)}</p>
          </div>
        </div>
        <div className="progress-bar h-2">
          <div className={`progress-fill ${barColor} h-2`} style={{ width: `${progressPct}%` }} />
        </div>
        <div className="flex justify-between text-xs text-slate-500 mt-1.5">
          <span>0</span>
          <span className="font-semibold text-white">{progressPct}% collected</span>
          <span>{formatVal(sg.target)}</span>
        </div>
      </div>

      {/* Contributor breakdown */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="text-xs text-brand-400 hover:text-brand-300 flex items-center gap-1 transition-colors"
      >
        <TrendingUp size={12} />
        {expanded ? 'Hide' : 'Show'} contributor breakdown
      </button>

      {expanded && sg.contributors?.length > 0 && (
        <div className="space-y-2 animate-fade-in">
          {sg.contributors.map((c, i) => {
            const pct = sg.target > 0 ? Math.round((c.actual / sg.target) * 100) : 0
            return (
              <div key={c.employee_id || i} className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-full bg-navy-600 flex items-center justify-center flex-shrink-0">
                  <span className="text-[10px] font-bold text-slate-300">
                    {c.employee_name?.split(' ').map(n => n[0]).join('').slice(0, 2)}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between text-xs mb-0.5">
                    <span className="text-slate-300 font-medium truncate">{c.employee_name}</span>
                    <span className="text-slate-500 flex-shrink-0 ml-2">{formatVal(c.actual)}</span>
                  </div>
                  <div className="progress-bar h-1">
                    <div className={`progress-fill ${barColor}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
                <span className="text-xs text-slate-500 flex-shrink-0 w-8 text-right">{pct}%</span>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default function SharedGoalsPage() {
  const [sharedGoals, setSharedGoals] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getSharedGoalsApi()
      .then(res => setSharedGoals(res.data))
      .catch(() => toast.error('Failed to load shared goals'))
      .finally(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="skeleton h-8 w-48 rounded-xl" />
        {[...Array(2)].map((_, i) => <div key={i} className="skeleton h-48 rounded-2xl" />)}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Share2 size={20} className="text-brand-400" />
            <h1 className="text-xl font-bold text-white">Shared Goals</h1>
          </div>
          <p className="text-sm text-slate-400">
            Team KPIs pushed to multiple members. Achievement aggregates automatically.
          </p>
        </div>
      </div>

      {sharedGoals.length === 0 ? (
        <div className="card p-12 text-center">
          <Share2 size={32} className="text-slate-600 mx-auto mb-3" />
          <p className="text-slate-400 font-medium">No shared goals yet.</p>
          <p className="text-sm text-slate-600 mt-1">Push a KPI to your team from the team dashboard.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {sharedGoals.map(sg => (
            <SharedGoalCard key={sg.id} sg={sg} />
          ))}
        </div>
      )}
    </div>
  )
}
