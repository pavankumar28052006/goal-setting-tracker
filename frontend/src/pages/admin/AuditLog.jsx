import { useState, useEffect } from 'react'
import { getAuditLogsApi } from '../../api/client'
import AuditTimeline from '../../components/shared/AuditTimeline'
import { GitBranch, Filter } from 'lucide-react'
import toast from 'react-hot-toast'
import { format } from 'date-fns'

const ACTION_COLORS = {
  created: 'badge-brand',
  updated: 'badge-slate',
  submitted_for_approval: 'badge-amber',
  goal_approved: 'badge-emerald',
  goal_approvedd: 'badge-emerald',
  goal_rejected: 'badge-rose',
  goal_rejectedd: 'badge-rose',
  deleted: 'badge-rose',
  admin_unlocked: 'badge-amber',
  cycle_created: 'badge-brand',
}

const ACTOR_ROLE_COLORS = {
  employee: 'text-brand-400',
  manager: 'text-emerald-400',
  admin: 'text-amber-400',
  system: 'text-slate-500',
}

export default function AuditLogPage() {
  const [logs, setLogs] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')
  const [view, setView] = useState('table') // 'table' | 'timeline'

  useEffect(() => {
    fetchLogs()
  }, [filter])

  const fetchLogs = async () => {
    setLoading(true)
    try {
      const params = filter !== 'all' ? { entity_type: filter } : {}
      const res = await getAuditLogsApi(params)
      setLogs(res.data)
    } catch {
      toast.error('Failed to load audit logs')
    } finally {
      setLoading(false)
    }
  }

  const actionLabel = (action) => action?.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="skeleton h-8 w-48 rounded-xl" />
        <div className="skeleton h-96 rounded-2xl" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <GitBranch size={20} className="text-brand-400" />
            <h1 className="text-xl font-bold text-white">Audit Trail</h1>
          </div>
          <p className="text-sm text-slate-400">{logs.length} events — complete history of all changes in the system.</p>
        </div>
        <div className="flex items-center gap-2">
          {/* View toggle */}
          <div className="flex items-center bg-navy-700 rounded-xl p-1 border border-navy-600">
            <button
              onClick={() => setView('table')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${view === 'table' ? 'bg-brand-500 text-white' : 'text-slate-400 hover:text-white'}`}
            >
              Table
            </button>
            <button
              onClick={() => setView('timeline')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${view === 'timeline' ? 'bg-brand-500 text-white' : 'text-slate-400 hover:text-white'}`}
            >
              Timeline
            </button>
          </div>
          {/* Filter */}
          <select
            value={filter}
            onChange={e => setFilter(e.target.value)}
            className="select text-xs py-1.5 w-36"
          >
            <option value="all">All Events</option>
            <option value="goal">Goals Only</option>
            <option value="cycle">Cycles Only</option>
          </select>
        </div>
      </div>

      {logs.length === 0 ? (
        <div className="card p-12 text-center text-slate-500">No audit events found.</div>
      ) : view === 'timeline' ? (
        <div className="card p-6">
          <AuditTimeline events={logs} />
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-navy-800/60">
                <tr>
                  <th className="table-header">Time</th>
                  <th className="table-header">Actor</th>
                  <th className="table-header">Action</th>
                  <th className="table-header">Entity</th>
                  <th className="table-header">Details</th>
                </tr>
              </thead>
              <tbody>
                {logs.map(log => (
                  <tr key={log.id} className="table-row">
                    <td className="table-cell text-slate-500 whitespace-nowrap font-mono text-xs">
                      {log.timestamp ? format(new Date(log.timestamp), 'dd MMM, HH:mm') : '—'}
                    </td>
                    <td className="table-cell">
                      <div>
                        <p className="text-slate-200 text-xs font-medium">{log.actor_name || '—'}</p>
                        <p className={`text-[10px] ${ACTOR_ROLE_COLORS[log.actor_role] || 'text-slate-500'}`}>
                          {log.actor_role}
                        </p>
                      </div>
                    </td>
                    <td className="table-cell">
                      <span className={`badge ${ACTION_COLORS[log.action] || 'badge-slate'} text-[11px]`}>
                        {actionLabel(log.action)}
                      </span>
                    </td>
                    <td className="table-cell text-xs text-slate-500">
                      {log.entity_type} <code className="text-slate-600 font-mono text-[10px]">{log.entity_id?.slice(-8)}</code>
                    </td>
                    <td className="table-cell max-w-xs">
                      {log.new_value?.comment && (
                        <p className="text-xs text-slate-400 italic truncate">"{log.new_value.comment}"</p>
                      )}
                      {log.new_value?.status && (
                        <p className="text-xs text-slate-500">→ {log.new_value.status}</p>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
