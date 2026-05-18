import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { getBlindSpotsApi } from '../../api/client'
import { ShieldAlert, Clock, TrendingDown, AlertTriangle, ExternalLink } from 'lucide-react'
import toast from 'react-hot-toast'

function BlindSpotCard({ title, count, description, color, items, renderItem }) {
  const colors = {
    amber: { bg: 'bg-amber-500/10', border: 'border-amber-500/30', text: 'text-amber-400', dot: 'bg-amber-500' },
    rose: { bg: 'bg-rose-500/10', border: 'border-rose-500/30', text: 'text-rose-400', dot: 'bg-rose-500' },
    orange: { bg: 'bg-orange-500/10', border: 'border-orange-500/30', text: 'text-orange-400', dot: 'bg-orange-500' },
  }
  const c = colors[color] || colors.amber

  return (
    <div className={`card p-5 space-y-4 border ${c.border} ${c.bg}`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className={`w-2 h-2 rounded-full ${c.dot}`} />
          <h3 className={`text-sm font-semibold ${c.text}`}>{title}</h3>
        </div>
        <span className={`text-2xl font-bold ${c.text}`}>{count}</span>
      </div>
      <p className="text-xs text-slate-400">{description}</p>
      {items.length > 0 && (
        <div className="space-y-2 border-t border-navy-600/40 pt-3">
          {items.map((item, i) => (
            <div key={i} className="flex items-center justify-between gap-2">
              {renderItem(item)}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default function BlindSpotPanel() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getBlindSpotsApi()
      .then(res => setData(res.data))
      .catch(() => toast.error('Failed to load blind spot data'))
      .finally(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="skeleton h-8 w-48 rounded-xl" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {[...Array(3)].map((_, i) => <div key={i} className="skeleton h-64 rounded-2xl" />)}
        </div>
      </div>
    )
  }

  const totalIssues = (data?.stale_members?.length || 0) +
    (data?.zero_progress_goals?.length || 0) +
    (data?.concentration_risks?.length || 0)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 mb-1">
          <ShieldAlert size={20} className="text-amber-400" />
          <h1 className="text-xl font-bold text-white">Blind Spot Panel</h1>
          {totalIssues > 0 && (
            <span className="badge-amber ml-1">{totalIssues} issue{totalIssues > 1 ? 's' : ''}</span>
          )}
        </div>
        <p className="text-sm text-slate-400">
          Things your team members might not have flagged, but you should probably know about.
        </p>
      </div>

      {totalIssues === 0 ? (
        <div className="card p-12 text-center">
          <ShieldAlert size={32} className="text-emerald-500 mx-auto mb-3" />
          <p className="text-slate-300 font-semibold">No blind spots detected.</p>
          <p className="text-sm text-slate-500 mt-1">Everyone's active, progress looks okay, and no single goal dominates.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Stale members */}
          <BlindSpotCard
            title="No Updates in 14+ Days"
            count={data.stale_members.length}
            color="amber"
            description="These team members haven't updated any goal in over 2 weeks. A quick nudge might help."
            items={data.stale_members}
            renderItem={(item) => (
              <>
                <div className="flex items-center gap-2">
                  <Clock size={13} className="text-amber-500 flex-shrink-0" />
                  <Link to={`/team/${item.employee_id}`} className="text-sm text-slate-200 hover:text-white font-medium">
                    {item.employee_name}
                  </Link>
                </div>
                <span className="text-xs text-amber-400 font-medium flex-shrink-0">
                  {item.days_since_update !== null ? `${item.days_since_update}d ago` : 'Never'}
                </span>
              </>
            )}
          />

          {/* Zero progress */}
          <BlindSpotCard
            title="Zero Progress Past Midpoint"
            count={data.zero_progress_goals.length}
            color="rose"
            description="Approved goals with no check-ins logged, but already past the 45-day quarter midpoint."
            items={data.zero_progress_goals}
            renderItem={(item) => (
              <>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-slate-200 font-medium truncate">{item.goal_title}</p>
                  <p className="text-xs text-slate-500">{item.employee_name} · {item.days_with_no_update}d old</p>
                </div>
                <Link to={`/team/${item.employee_id}`} className="flex-shrink-0">
                  <ExternalLink size={13} className="text-slate-500 hover:text-slate-300" />
                </Link>
              </>
            )}
          />

          {/* Concentration risk */}
          <BlindSpotCard
            title="Weightage Concentration Risk"
            count={data.concentration_risks.length}
            color="orange"
            description="A single goal holds 60%+ of this person's total weightage. If that goal slips, their entire appraisal is affected."
            items={data.concentration_risks}
            renderItem={(item) => (
              <>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-slate-200 font-medium truncate">{item.goal_title}</p>
                  <p className="text-xs text-slate-500">{item.employee_name}</p>
                </div>
                <span className="text-sm font-bold text-orange-400 flex-shrink-0">{item.weightage}%</span>
              </>
            )}
          />
        </div>
      )}

      {/* Help text */}
      <div className="text-xs text-slate-600 text-center">
        Blind spots update in real time. Stale = no goal update in 14 days · Zero progress = no check-in past day 45 · Concentration = any goal ≥ 60% weight.
      </div>
    </div>
  )
}
