import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import {
  getMyGoalsApi, submitGoalApi, deleteGoalApi,
  getActiveWindowApi, getWeightageStatusApi
} from '../../api/client'
import GoalCard from '../../components/shared/GoalCard'
import CountdownTimer from '../../components/shared/CountdownTimer'
import { Plus, Target, CheckCircle, Clock, AlertCircle, TrendingUp, Scale } from 'lucide-react'
import toast from 'react-hot-toast'

function StatCard({ label, value, sub, icon: Icon, color = 'brand' }) {
  const colors = {
    brand: 'text-brand-400 bg-brand-500/10',
    emerald: 'text-emerald-400 bg-emerald-500/10',
    amber: 'text-amber-400 bg-amber-500/10',
    rose: 'text-rose-400 bg-rose-500/10',
    slate: 'text-slate-400 bg-navy-600',
  }
  return (
    <div className="card p-4 flex items-center gap-4">
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${colors[color]}`}>
        <Icon size={18} className={colors[color].split(' ')[0]} />
      </div>
      <div>
        <p className="text-2xl font-bold text-white leading-none">{value}</p>
        <p className="text-xs text-slate-400 mt-0.5">{label}</p>
        {sub && <p className="text-[11px] text-slate-600 mt-0.5">{sub}</p>}
      </div>
    </div>
  )
}

export default function EmployeeDashboard() {
  const { user } = useAuth()
  const [goals, setGoals] = useState([])
  const [windowInfo, setWindowInfo] = useState(null)
  const [weightageStatus, setWeightageStatus] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    setLoading(true)
    try {
      const [goalsRes, windowRes, weightRes] = await Promise.all([
        getMyGoalsApi(),
        getActiveWindowApi(),
        getWeightageStatusApi(),
      ])
      setGoals(goalsRes.data.filter(g => g.status !== 'deleted'))
      setWindowInfo(windowRes.data)
      setWeightageStatus(weightRes.data)
    } catch (err) {
      toast.error('Failed to load dashboard data')
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (goalId) => {
    try {
      await submitGoalApi(goalId)
      toast.success('Goal submitted for review!')
      fetchData()
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Submission failed')
    }
  }

  const handleDelete = async (goalId) => {
    if (!confirm('Delete this goal?')) return
    try {
      await deleteGoalApi(goalId)
      toast.success('Goal removed.')
      setGoals(prev => prev.filter(g => g.id !== goalId))
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Delete failed')
    }
  }

  // Stats
  const approved = goals.filter(g => g.status === 'approved').length
  const pending = goals.filter(g => g.status === 'pending_approval').length
  const needsWork = goals.filter(g => g.status === 'rejected').length
  const healthScores = goals.map(g => g.health_score).filter(s => s !== null)
  const avgHealth = healthScores.length
    ? Math.round(healthScores.reduce((a, b) => a + b, 0) / healthScores.length)
    : null

  const weightageOk = weightageStatus?.total_weightage === 100
  const weightageWarning = weightageStatus?.total_weightage > 100

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="skeleton h-8 w-48 rounded-xl" />
        <div className="grid grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => <div key={i} className="skeleton h-20 rounded-2xl" />)}
        </div>
        <div className="grid grid-cols-2 gap-4">
          {[...Array(4)].map((_, i) => <div key={i} className="skeleton h-40 rounded-2xl" />)}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl font-bold text-white">
            Hey {user?.name?.split(' ')[0]} 👋
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">Here's where your goals stand today.</p>
        </div>
        {goals.length < 8 && (
          <Link to="/goals/new" className="btn-primary">
            <Plus size={16} />
            Add Goal
          </Link>
        )}
      </div>

      {/* Active window banner */}
      {windowInfo?.active_window && (
        <div className="flex items-center justify-between p-4 rounded-2xl bg-navy-700/60 border border-brand-500/30">
          <div>
            <p className="text-sm font-semibold text-white">
              {windowInfo.active_window === 'goal_setting' ? '📋 Goal Setting Window Open'
                : `📊 ${windowInfo.quarter} Check-in Window Open`}
            </p>
            <p className="text-xs text-slate-400 mt-0.5">{windowInfo.message}</p>
          </div>
          {windowInfo.deadline && (
            <CountdownTimer deadline={windowInfo.deadline} label="Closes in" />
          )}
        </div>
      )}

      {/* Stats row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Goals" value={goals.length} sub={`max 8`} icon={Target} color="brand" />
        <StatCard label="Approved" value={approved} icon={CheckCircle} color="emerald" />
        <StatCard label="Awaiting Review" value={pending} icon={Clock} color="amber" />
        <StatCard
          label="Avg Health Score"
          value={avgHealth ?? '—'}
          sub={avgHealth >= 75 ? 'On track' : avgHealth >= 50 ? 'Watch this' : avgHealth !== null ? 'Needs attention' : 'No data yet'}
          icon={TrendingUp}
          color={avgHealth >= 75 ? 'emerald' : avgHealth >= 50 ? 'amber' : avgHealth !== null ? 'rose' : 'slate'}
        />
      </div>

      {/* Weightage tracker */}
      {weightageStatus && (
        <div className={`p-4 rounded-2xl border flex items-center justify-between gap-4
          ${weightageWarning ? 'bg-rose-500/10 border-rose-500/30'
            : weightageOk ? 'bg-emerald-500/10 border-emerald-500/30'
            : 'bg-navy-700/60 border-navy-600/60'}`}
        >
          <div className="flex items-center gap-3">
            <Scale size={18} className={weightageWarning ? 'text-rose-400' : weightageOk ? 'text-emerald-400' : 'text-amber-400'} />
            <div>
              <p className="text-sm font-semibold text-white">
                Total Weightage: {weightageStatus.total_weightage}%
                {weightageOk && ' ✓'}
              </p>
              <p className="text-xs text-slate-400">
                {weightageOk
                  ? 'Weightage sums to exactly 100% — you\'re good to submit all goals.'
                  : weightageWarning
                  ? 'Over 100% — reduce weightage on some goals before submitting.'
                  : `${weightageStatus.remaining}% remaining to allocate across your goals.`}
              </p>
            </div>
          </div>
          <div className="flex-shrink-0 w-32">
            <div className="progress-bar">
              <div
                className={`progress-fill ${weightageWarning ? 'bg-rose-500' : weightageOk ? 'bg-emerald-500' : 'bg-amber-500'}`}
                style={{ width: `${Math.min(weightageStatus.total_weightage, 100)}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Rejected goals alert */}
      {needsWork > 0 && (
        <div className="alert-warning">
          <AlertCircle size={16} className="flex-shrink-0 mt-0.5" />
          <span>
            <strong>{needsWork} goal{needsWork > 1 ? 's' : ''}</strong> were returned for rework.
            Review the comments and resubmit when ready.
          </span>
        </div>
      )}

      {/* Goals grid */}
      {goals.length === 0 ? (
        <div className="card p-12 text-center">
          <Target size={32} className="text-slate-600 mx-auto mb-3" />
          <p className="text-slate-400 font-medium">No goals yet.</p>
          <p className="text-sm text-slate-600 mt-1 mb-4">Start by adding your first performance goal for this cycle.</p>
          <Link to="/goals/new" className="btn-primary inline-flex">
            <Plus size={16} />
            Add your first goal
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {goals.map(goal => (
            <GoalCard
              key={goal.id}
              goal={goal}
              onSubmit={handleSubmit}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}
    </div>
  )
}
