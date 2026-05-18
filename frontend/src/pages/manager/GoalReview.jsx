import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { getPendingApprovalsApi, approveGoalApi, getEmployeeGoalsApi } from '../../api/client'
import HealthScore from '../../components/shared/HealthScore'
import { ArrowLeft, CheckCircle, XCircle, MessageSquare, ChevronDown, ChevronUp } from 'lucide-react'
import toast from 'react-hot-toast'
import { format } from 'date-fns'

const uomLabels = {
  numeric: 'Numeric',
  percent: 'Percentage (%)',
  timeline: 'Timeline',
  zero_based: 'Zero-based',
}

function GoalReviewCard({ goal, onDecision, showActions = true }) {
  const [expanded, setExpanded] = useState(false)
  const [action, setAction] = useState(null) // 'approve' | 'reject'
  const [comment, setComment] = useState('')
  const [processing, setProcessing] = useState(false)

  const handleDecision = async (act) => {
    if (act === 'reject' && !comment.trim()) {
      toast.error("You need to leave a comment when returning a goal for rework — the employee needs to know what to fix.")
      return
    }
    setProcessing(true)
    try {
      await onDecision(goal.id, act, comment)
      toast.success(act === 'approve' ? 'Goal approved and locked.' : 'Returned for rework.')
    } finally {
      setProcessing(false)
      setAction(null)
    }
  }

  return (
    <div className="card p-5 space-y-4 animate-slide-up">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <span className="text-xs text-slate-500 font-medium uppercase tracking-wider">{goal.thrust_area}</span>
            {goal.owner_name && (
              <span className="badge-brand text-[11px]">{goal.owner_name}</span>
            )}
          </div>
          <h3 className="text-sm font-semibold text-white leading-snug">{goal.title}</h3>
        </div>
        <button onClick={() => setExpanded(!expanded)} className="btn-ghost p-2 flex-shrink-0">
          {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>
      </div>

      {/* Meta */}
      <div className="flex gap-3 flex-wrap text-xs text-slate-500">
        <span>UoM: <strong className="text-slate-300">{uomLabels[goal.uom_type]}</strong></span>
        <span>·</span>
        <span>Target: <strong className="text-slate-300">{Number(goal.target)?.toLocaleString('en-IN')}</strong></span>
        <span>·</span>
        <span>Weightage: <strong className="text-slate-300">{goal.weightage}%</strong></span>
        {goal.deadline && (
          <>
            <span>·</span>
            <span>Deadline: <strong className="text-slate-300">{format(new Date(goal.deadline), 'dd MMM yyyy')}</strong></span>
          </>
        )}
      </div>

      {/* Description (expandable) */}
      {expanded && (
        <div className="bg-navy-800 rounded-xl p-3 text-sm text-slate-300 leading-relaxed animate-fade-in">
          {goal.description}
        </div>
      )}

      {/* Actions */}
      {showActions && (
        <div className="border-t border-navy-600/40 pt-4 space-y-3">
          {action === null && (
            <div className="flex items-center gap-2">
              <button
                onClick={() => handleDecision('approve')}
                disabled={processing}
                className="btn-success btn-sm flex-1 justify-center"
              >
                {processing ? <div className="w-4 h-4 border border-white/30 border-t-white rounded-full animate-spin" /> : <><CheckCircle size={14} /> Approve</>}
              </button>
              <button
                onClick={() => setAction('reject')}
                className="btn-danger btn-sm flex-1 justify-center"
              >
                <XCircle size={14} /> Return for Rework
              </button>
            </div>
          )}

          {action === 'reject' && (
            <div className="space-y-2 animate-slide-up">
              <label className="label flex items-center gap-1.5">
                <MessageSquare size={12} />
                What needs to change?
              </label>
              <textarea
                className="textarea"
                value={comment}
                onChange={e => setComment(e.target.value)}
                placeholder="Be specific — the employee will use this to revise their goal. E.g. 'The target isn't measurable. Define a baseline number and what method you'll use to track.'"
                rows={3}
              />
              <div className="flex gap-2">
                <button
                  onClick={() => handleDecision('reject')}
                  disabled={processing}
                  className="btn-danger btn-sm"
                >
                  {processing ? <div className="w-4 h-4 border border-white/30 border-t-white rounded-full animate-spin" /> : 'Send Back'}
                </button>
                <button onClick={() => setAction(null)} className="btn-ghost btn-sm">Cancel</button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default function GoalReview({ approvalMode = false }) {
  const { employeeId } = useParams()
  const navigate = useNavigate()
  const [goals, setGoals] = useState([])
  const [employeeName, setEmployeeName] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (approvalMode) {
      fetchPendingApprovals()
    } else {
      fetchEmployeeGoals()
    }
  }, [employeeId, approvalMode])

  const fetchPendingApprovals = async () => {
    setLoading(true)
    try {
      const res = await getPendingApprovalsApi()
      setGoals(res.data)
    } catch {
      toast.error('Failed to load pending approvals')
    } finally {
      setLoading(false)
    }
  }

  const fetchEmployeeGoals = async () => {
    setLoading(true)
    try {
      const res = await getEmployeeGoalsApi(employeeId)
      setGoals(res.data.goals)
      setEmployeeName(res.data.employee?.name)
    } catch {
      toast.error('Failed to load employee goals')
    } finally {
      setLoading(false)
    }
  }

  const handleDecision = async (goalId, action, comment) => {
    await approveGoalApi(goalId, action, comment || null)
    if (approvalMode) {
      setGoals(prev => prev.filter(g => g.id !== goalId))
    } else {
      fetchEmployeeGoals()
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="skeleton h-8 w-64 rounded-xl" />
        {[...Array(3)].map((_, i) => <div key={i} className="skeleton h-40 rounded-2xl" />)}
      </div>
    )
  }

  const pendingGoals = goals.filter(g => g.status === 'pending_approval')
  const approvedGoals = goals.filter(g => g.status === 'approved')
  const otherGoals = goals.filter(g => !['pending_approval', 'approved'].includes(g.status))

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <button onClick={() => navigate(-1)} className="btn-ghost p-2">
          <ArrowLeft size={18} />
        </button>
        <div>
          <h1 className="text-xl font-bold text-white">
            {approvalMode ? 'Pending Approvals' : `${employeeName || 'Employee'}'s Goals`}
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            {approvalMode
              ? `${goals.length} goal${goals.length !== 1 ? 's' : ''} waiting for your review`
              : `${goals.length} goals across all statuses`}
          </p>
        </div>
      </div>

      {/* Pending section */}
      {pendingGoals.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <h2 className="section-title text-amber-400">Needs Review ({pendingGoals.length})</h2>
          </div>
          {pendingGoals.map(goal => (
            <GoalReviewCard
              key={goal.id}
              goal={goal}
              onDecision={handleDecision}
              showActions
            />
          ))}
        </div>
      )}

      {/* Empty state for approval mode */}
      {approvalMode && goals.length === 0 && (
        <div className="card p-12 text-center">
          <CheckCircle size={32} className="text-emerald-500 mx-auto mb-3" />
          <p className="text-slate-300 font-medium">You're all caught up.</p>
          <p className="text-sm text-slate-500 mt-1">No goals waiting for review right now.</p>
        </div>
      )}

      {/* Approved + other (for employee view) */}
      {!approvalMode && approvedGoals.length > 0 && (
        <div className="space-y-3">
          <h2 className="section-title text-emerald-400">Approved & Active ({approvedGoals.length})</h2>
          {approvedGoals.map(goal => {
            const latestActual = goal.quarterly_actuals?.[goal.quarterly_actuals.length - 1]
            return (
              <div key={goal.id} className="card p-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-slate-500 font-medium uppercase tracking-wider mb-1">{goal.thrust_area}</p>
                    <h3 className="text-sm font-semibold text-white">{goal.title}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">Target: {Number(goal.target)?.toLocaleString('en-IN')} · {goal.weightage}% weight</p>
                  </div>
                  <HealthScore score={goal.health_score} reasoning={goal.health_reasoning} size="sm" />
                </div>

                {/* Planned vs Actual */}
                <div className="grid grid-cols-4 gap-2">
                  {['Q1', 'Q2', 'Q3', 'Q4'].map(q => {
                    const actual = goal.quarterly_actuals?.find(a => a.quarter === q)
                    return (
                      <div key={q} className={`p-2.5 rounded-xl text-center ${actual ? 'bg-emerald-500/10 border border-emerald-500/30' : 'bg-navy-800'}`}>
                        <p className="text-[10px] text-slate-500">{q}</p>
                        <p className={`text-xs font-bold mt-0.5 ${actual ? 'text-emerald-400' : 'text-slate-600'}`}>
                          {actual ? Number(actual.value).toLocaleString('en-IN') : '—'}
                        </p>
                      </div>
                    )
                  })}
                </div>

                {/* Manager comment form */}
                {latestActual && goal.checkins?.length > 0 && (
                  <div className="border-t border-navy-600/40 pt-3">
                    <p className="text-xs text-slate-500 italic">
                      {goal.checkins[goal.checkins.length - 1]?.manager_comment
                        ? `Your comment: "${goal.checkins[goal.checkins.length - 1].manager_comment}"`
                        : 'No check-in comment yet.'}
                    </p>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {!approvalMode && otherGoals.length > 0 && (
        <div className="space-y-3">
          <h2 className="section-title text-slate-400">Other Goals</h2>
          {otherGoals.map(goal => (
            <GoalReviewCard key={goal.id} goal={goal} onDecision={handleDecision} showActions={goal.status === 'pending_approval'} />
          ))}
        </div>
      )}
    </div>
  )
}
