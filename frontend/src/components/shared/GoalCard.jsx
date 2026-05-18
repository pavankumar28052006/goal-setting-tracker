/**
 * GoalCard.jsx — Goal summary card used on the employee dashboard.
 * Shows key info, status badge, health score, and progress.
 */

import { Link } from 'react-router-dom'
import { Lock, ChevronRight, AlertCircle, CheckCircle, Clock, Edit } from 'lucide-react'
import HealthScore from './HealthScore'

const statusConfig = {
  draft: { label: 'Draft', badge: 'badge-slate', icon: Edit },
  pending_approval: { label: 'Awaiting Review', badge: 'badge-amber', icon: Clock },
  approved: { label: 'Approved', badge: 'badge-emerald', icon: CheckCircle },
  rejected: { label: 'Needs Rework', badge: 'badge-rose', icon: AlertCircle },
  locked: { label: 'Locked', badge: 'badge-slate', icon: Lock },
}

const uomLabels = {
  numeric: 'Numeric',
  percent: 'Percent (%)',
  timeline: 'Timeline',
  zero_based: 'Zero-based',
}

function ProgressBar({ goal }) {
  const actuals = goal.quarterly_actuals || []
  if (!actuals.length || !goal.target) return null

  const latestActual = actuals[actuals.length - 1]?.value || 0
  let pct = 0

  if (goal.uom_type === 'zero_based') {
    pct = latestActual === 0 ? 100 : 0
  } else {
    pct = Math.min(100, (latestActual / goal.target) * 100)
  }

  const barColor = pct >= 100 ? 'bg-emerald-500'
    : pct >= 60 ? 'bg-brand-500'
    : pct >= 30 ? 'bg-amber-500'
    : 'bg-rose-500'

  return (
    <div className="mt-3">
      <div className="flex justify-between text-xs text-slate-500 mb-1">
        <span>Progress</span>
        <span>{Math.round(pct)}%</span>
      </div>
      <div className="progress-bar">
        <div
          className={`progress-fill ${barColor}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}

export default function GoalCard({ goal, onSubmit, onDelete }) {
  const status = statusConfig[goal.status] || statusConfig.draft
  const StatusIcon = status.icon

  const latestActual = goal.quarterly_actuals?.length
    ? goal.quarterly_actuals[goal.quarterly_actuals.length - 1]
    : null

  return (
    <div className="card-hover p-5 flex flex-col gap-3 group animate-slide-up">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">
              {goal.thrust_area}
            </span>
            <span className={`badge ${status.badge}`}>
              <StatusIcon size={10} />
              {status.label}
            </span>
            {goal.lock_state && (
              <span className="badge-slate">
                <Lock size={10} /> Locked
              </span>
            )}
          </div>
          <h3 className="text-sm font-semibold text-slate-100 leading-snug truncate group-hover:text-white">
            {goal.title}
          </h3>
        </div>
        <div className="flex items-center gap-3 flex-shrink-0">
          <HealthScore score={goal.health_score} reasoning={goal.health_reasoning} size="sm" />
        </div>
      </div>

      {/* Meta row */}
      <div className="flex items-center gap-3 flex-wrap text-xs text-slate-500">
        <span>Weightage: <strong className="text-slate-300">{goal.weightage}%</strong></span>
        <span>·</span>
        <span>UoM: <strong className="text-slate-300">{uomLabels[goal.uom_type] || goal.uom_type}</strong></span>
        <span>·</span>
        <span>Target: <strong className="text-slate-300">{goal.target?.toLocaleString('en-IN')}</strong></span>
        {latestActual && (
          <>
            <span>·</span>
            <span>{latestActual.quarter}: <strong className="text-slate-300">{latestActual.value?.toLocaleString('en-IN')}</strong></span>
          </>
        )}
      </div>

      {/* Rejection comment */}
      {goal.status === 'rejected' && goal.rejection_comment && (
        <div className="alert-error text-xs">
          <AlertCircle size={14} className="flex-shrink-0 mt-0.5" />
          <span><strong>Returned for rework:</strong> {goal.rejection_comment}</span>
        </div>
      )}

      {/* Progress bar */}
      <ProgressBar goal={goal} />

      {/* Actions */}
      <div className="flex items-center justify-between pt-1">
        <div className="flex items-center gap-2">
          {(goal.status === 'draft' || goal.status === 'rejected') && (
            <>
              <Link to={`/goals/${goal.id}`} className="btn btn-sm btn-secondary">
                Edit
              </Link>
              {goal.status === 'draft' && (
                <button onClick={() => onSubmit?.(goal.id)} className="btn btn-sm btn-primary">
                  Submit for review
                </button>
              )}
              {goal.status === 'rejected' && (
                <button onClick={() => onSubmit?.(goal.id)} className="btn btn-sm btn-primary">
                  Resubmit
                </button>
              )}
            </>
          )}
          {goal.status === 'approved' && (
            <Link to={`/goals/${goal.id}`} className="btn btn-sm btn-secondary">
              View details
            </Link>
          )}
        </div>
        <Link to={`/goals/${goal.id}`} className="text-slate-600 hover:text-slate-400 transition-colors">
          <ChevronRight size={16} />
        </Link>
      </div>
    </div>
  )
}
