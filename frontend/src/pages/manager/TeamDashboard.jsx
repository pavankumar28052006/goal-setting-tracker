import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { getTeamApi, getBlindSpotsApi } from '../../api/client'
import HealthScore from '../../components/shared/HealthScore'
import { Users, TrendingUp, AlertTriangle, ChevronRight, ShieldAlert } from 'lucide-react'
import toast from 'react-hot-toast'

function MemberCard({ member }) {
  const approvedGoals = member.goals?.filter(g => g.status === 'approved') || []
  const pendingGoals = member.goals?.filter(g => g.status === 'pending_approval') || []

  return (
    <Link
      to={`/team/${member.id}`}
      className="card-hover p-5 block animate-slide-up"
    >
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-navy-600 border border-navy-500 flex items-center justify-center flex-shrink-0">
            <span className="text-sm font-bold text-slate-300">
              {member.name.split(' ').map(n => n[0]).join('').slice(0, 2)}
            </span>
          </div>
          <div>
            <p className="text-sm font-semibold text-white">{member.name}</p>
            <p className="text-xs text-slate-500">{member.department || 'No department'}</p>
          </div>
        </div>
        <HealthScore score={member.avg_health_score} reasoning="Average health score across approved goals" size="sm" />
      </div>

      {/* Goal stats */}
      <div className="grid grid-cols-3 gap-2 mb-3">
        <div className="bg-navy-800 rounded-xl p-2.5 text-center">
          <p className="text-sm font-bold text-white">{member.goal_count}</p>
          <p className="text-[10px] text-slate-500">Total Goals</p>
        </div>
        <div className="bg-navy-800 rounded-xl p-2.5 text-center">
          <p className="text-sm font-bold text-emerald-400">{approvedGoals.length}</p>
          <p className="text-[10px] text-slate-500">Approved</p>
        </div>
        <div className="bg-navy-800 rounded-xl p-2.5 text-center">
          <p className="text-sm font-bold text-amber-400">{pendingGoals.length}</p>
          <p className="text-[10px] text-slate-500">Pending</p>
        </div>
      </div>

      {/* Weightage bar (visual weight distribution) */}
      {approvedGoals.length > 0 && (
        <div className="mt-2">
          <div className="flex items-center gap-1 h-2 rounded-full overflow-hidden bg-navy-700">
            {approvedGoals.map((g, i) => {
              const colors = ['bg-brand-500', 'bg-emerald-500', 'bg-amber-500', 'bg-rose-400', 'bg-purple-500']
              return (
                <div
                  key={g.id}
                  className={`h-full ${colors[i % colors.length]}`}
                  style={{ width: `${g.weightage}%` }}
                  title={`${g.title}: ${g.weightage}%`}
                />
              )
            })}
          </div>
          <p className="text-[10px] text-slate-600 mt-1">Weightage distribution across approved goals</p>
        </div>
      )}

      <div className="flex justify-end mt-3">
        <ChevronRight size={14} className="text-slate-600" />
      </div>
    </Link>
  )
}

export default function TeamDashboard() {
  const [team, setTeam] = useState([])
  const [blindSpots, setBlindSpots] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    setLoading(true)
    try {
      const [teamRes, bsRes] = await Promise.all([
        getTeamApi(),
        getBlindSpotsApi(),
      ])
      setTeam(teamRes.data)
      setBlindSpots(bsRes.data)
    } catch {
      toast.error('Failed to load team data')
    } finally {
      setLoading(false)
    }
  }

  const totalPending = team.reduce((acc, m) => 
    acc + (m.goals?.filter(g => g.status === 'pending_approval').length || 0), 0
  )

  const hasBlindSpots = blindSpots && (
    blindSpots.stale_count > 0 ||
    blindSpots.zero_progress_count > 0 ||
    blindSpots.concentration_risk_count > 0
  )

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="skeleton h-8 w-48 rounded-xl" />
        <div className="grid grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => <div key={i} className="skeleton h-20 rounded-2xl" />)}
        </div>
        <div className="grid grid-cols-2 gap-4">
          {[...Array(4)].map((_, i) => <div key={i} className="skeleton h-48 rounded-2xl" />)}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-xl font-bold text-white">My Team</h1>
          <p className="text-sm text-slate-400 mt-0.5">{team.length} direct reports · Click any member to review their goals.</p>
        </div>
        <div className="flex items-center gap-2">
          {totalPending > 0 && (
            <Link to="/approvals" className="btn-primary btn-sm">
              {totalPending} pending review{totalPending > 1 ? 's' : ''}
            </Link>
          )}
          <Link to="/blind-spots" className="btn-secondary btn-sm">
            <ShieldAlert size={14} />
            Blind Spots
            {hasBlindSpots && (
              <span className="ml-1 w-4 h-4 rounded-full bg-rose-500 text-[10px] font-bold flex items-center justify-center">
                {blindSpots.summary.stale_count + blindSpots.summary.zero_progress_count + blindSpots.summary.concentration_risk_count}
              </span>
            )}
          </Link>
        </div>
      </div>

      {/* Blind spot quick summary */}
      {hasBlindSpots && (
        <div className="alert-warning flex-wrap gap-y-2">
          <AlertTriangle size={16} className="flex-shrink-0" />
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
            {blindSpots.summary.stale_count > 0 && (
              <span><strong>{blindSpots.summary.stale_count}</strong> members with no update in 14+ days</span>
            )}
            {blindSpots.summary.zero_progress_count > 0 && (
              <span><strong>{blindSpots.summary.zero_progress_count}</strong> goals with 0% progress</span>
            )}
            {blindSpots.summary.concentration_risk_count > 0 && (
              <span><strong>{blindSpots.summary.concentration_risk_count}</strong> weightage concentration risks</span>
            )}
            <Link to="/blind-spots" className="font-semibold text-amber-300 hover:text-amber-200">
              See details →
            </Link>
          </div>
        </div>
      )}

      {/* Team stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="card p-4">
          <p className="text-2xl font-bold text-white">{team.length}</p>
          <p className="text-xs text-slate-500 mt-0.5">Team Members</p>
        </div>
        <div className="card p-4">
          <p className="text-2xl font-bold text-amber-400">{totalPending}</p>
          <p className="text-xs text-slate-500 mt-0.5">Awaiting Approval</p>
        </div>
        <div className="card p-4">
          <p className="text-2xl font-bold text-emerald-400">
            {team.filter(m => (m.avg_health_score || 0) >= 75).length}
          </p>
          <p className="text-xs text-slate-500 mt-0.5">Members On Track</p>
        </div>
        <div className="card p-4">
          <p className="text-2xl font-bold text-rose-400">
            {team.filter(m => m.avg_health_score !== null && m.avg_health_score < 50).length}
          </p>
          <p className="text-xs text-slate-500 mt-0.5">At Risk</p>
        </div>
      </div>

      {/* Member cards */}
      {team.length === 0 ? (
        <div className="card p-12 text-center">
          <Users size={32} className="text-slate-600 mx-auto mb-3" />
          <p className="text-slate-400">No team members found.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {team.map(member => (
            <MemberCard key={member.id} member={member} />
          ))}
        </div>
      )}
    </div>
  )
}
