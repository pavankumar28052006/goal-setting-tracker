import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { getMyGoalsApi, getGoalTimelineApi, submitGoalApi, updateGoalApi } from '../../api/client'
import AuditTimeline from '../../components/shared/AuditTimeline'
import HealthScore from '../../components/shared/HealthScore'
import { ArrowLeft, Lock, Send, Edit2, X, Check, AlertCircle } from 'lucide-react'
import toast from 'react-hot-toast'
import { format } from 'date-fns'

const statusBadge = {
  draft: 'badge-slate',
  pending_approval: 'badge-amber',
  approved: 'badge-emerald',
  rejected: 'badge-rose',
}

const uomLabels = {
  numeric: 'Numeric',
  percent: 'Percentage (%)',
  timeline: 'Timeline',
  zero_based: 'Zero-based',
}

export default function GoalDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [goal, setGoal] = useState(null)
  const [timeline, setTimeline] = useState([])
  const [loading, setLoading] = useState(true)
  const [timelineLoading, setTimelineLoading] = useState(true)
  const [editing, setEditing] = useState(false)
  const [editForm, setEditForm] = useState({})
  const [saving, setSaving] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    fetchGoal()
    fetchTimeline()
  }, [id])

  const fetchGoal = async () => {
    setLoading(true)
    try {
      const res = await getMyGoalsApi()
      const found = res.data.find(g => g.id === id)
      if (!found) { navigate('/dashboard'); return }
      setGoal(found)
      setEditForm({
        title: found.title,
        description: found.description,
        target: found.target,
        weightage: found.weightage,
      })
    } catch {
      toast.error('Failed to load goal')
    } finally {
      setLoading(false)
    }
  }

  const fetchTimeline = async () => {
    setTimelineLoading(true)
    try {
      const res = await getGoalTimelineApi(id)
      setTimeline(res.data)
    } catch {} finally {
      setTimelineLoading(false)
    }
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      await updateGoalApi(id, editForm)
      toast.success('Goal updated.')
      setEditing(false)
      fetchGoal()
      fetchTimeline()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Update failed')
    } finally {
      setSaving(false)
    }
  }

  const handleSubmit = async () => {
    setSubmitting(true)
    try {
      await submitGoalApi(id)
      toast.success('Submitted for review!')
      fetchGoal()
      fetchTimeline()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Submission failed')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto space-y-4">
        <div className="skeleton h-8 w-64 rounded-xl" />
        <div className="skeleton h-48 rounded-2xl" />
        <div className="skeleton h-64 rounded-2xl" />
      </div>
    )
  }

  if (!goal) return null

  const canEdit = !goal.lock_state && (goal.status === 'draft' || goal.status === 'rejected')

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center gap-4">
        <button onClick={() => navigate(-1)} className="btn-ghost p-2">
          <ArrowLeft size={18} />
        </button>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs text-slate-500 font-medium uppercase tracking-wider">{goal.thrust_area}</span>
            <span className={`badge ${statusBadge[goal.status] || 'badge-slate'}`}>{goal.status?.replace('_', ' ')}</span>
            {goal.lock_state && <span className="badge-slate"><Lock size={10} /> Locked</span>}
          </div>
          <h1 className="text-lg font-bold text-white mt-1 truncate">{goal.title}</h1>
        </div>
        <HealthScore score={goal.health_score} reasoning={goal.health_reasoning} size="md" />
      </div>

      {/* Rejection comment */}
      {goal.status === 'rejected' && goal.rejection_comment && (
        <div className="alert-error">
          <AlertCircle size={16} className="flex-shrink-0 mt-0.5" />
          <div>
            <strong>Returned for rework:</strong>
            <p className="mt-0.5">{goal.rejection_comment}</p>
          </div>
        </div>
      )}

      {/* Main card */}
      <div className="card p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="section-title">Goal Details</h2>
          {canEdit && !editing && (
            <button onClick={() => setEditing(true)} className="btn-secondary btn-sm">
              <Edit2 size={14} /> Edit
            </button>
          )}
          {editing && (
            <div className="flex items-center gap-2">
              <button onClick={() => setEditing(false)} className="btn-ghost btn-sm">
                <X size={14} /> Cancel
              </button>
              <button onClick={handleSave} disabled={saving} className="btn-success btn-sm">
                {saving ? <div className="w-3 h-3 border border-white/30 border-t-white rounded-full animate-spin" /> : <><Check size={14} /> Save</>}
              </button>
            </div>
          )}
        </div>

        {editing ? (
          <div className="space-y-4">
            <div>
              <label className="label">Title</label>
              <input
                className="input"
                value={editForm.title}
                onChange={e => setEditForm(p => ({ ...p, title: e.target.value }))}
              />
            </div>
            <div>
              <label className="label">Description</label>
              <textarea
                className="textarea"
                value={editForm.description}
                onChange={e => setEditForm(p => ({ ...p, description: e.target.value }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="label">Target</label>
                <input
                  type="number"
                  className="input"
                  value={editForm.target}
                  onChange={e => setEditForm(p => ({ ...p, target: e.target.value }))}
                />
              </div>
              <div>
                <label className="label">Weightage (%)</label>
                <input
                  type="number"
                  className="input"
                  value={editForm.weightage}
                  onChange={e => setEditForm(p => ({ ...p, weightage: e.target.value }))}
                  min="10"
                />
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-slate-300 text-sm leading-relaxed">{goal.description}</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: 'UoM', value: uomLabels[goal.uom_type] },
                { label: 'Target', value: goal.target?.toLocaleString('en-IN') },
                { label: 'Weightage', value: `${goal.weightage}%` },
                { label: 'Deadline', value: goal.deadline ? format(new Date(goal.deadline), 'dd MMM yyyy') : '—' },
              ].map(({ label, value }) => (
                <div key={label} className="bg-navy-800 rounded-xl p-3">
                  <p className="text-[11px] text-slate-500 uppercase tracking-wider mb-1">{label}</p>
                  <p className="text-sm font-semibold text-white">{value}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Quarterly actuals */}
        {goal.quarterly_actuals?.length > 0 && (
          <div>
            <p className="label mb-2">Quarterly Achievements</p>
            <div className="grid grid-cols-4 gap-2">
              {['Q1', 'Q2', 'Q3', 'Q4'].map(q => {
                const actual = goal.quarterly_actuals.find(a => a.quarter === q)
                return (
                  <div key={q} className={`p-3 rounded-xl text-center ${actual ? 'bg-brand-500/10 border border-brand-500/30' : 'bg-navy-800'}`}>
                    <p className="text-[11px] text-slate-500 mb-1">{q}</p>
                    <p className={`text-sm font-bold ${actual ? 'text-brand-300' : 'text-slate-600'}`}>
                      {actual ? actual.value?.toLocaleString('en-IN') : '—'}
                    </p>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* Submit action */}
        {canEdit && (
          <button
            onClick={handleSubmit}
            disabled={submitting}
            className="btn-primary w-full justify-center py-3"
          >
            {submitting
              ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              : <><Send size={16} /> Submit for Manager Review</>}
          </button>
        )}
      </div>

      {/* Audit Timeline */}
      <div className="card p-6">
        <h2 className="section-title mb-4">Goal Timeline</h2>
        <AuditTimeline events={timeline} loading={timelineLoading} />
      </div>
    </div>
  )
}
