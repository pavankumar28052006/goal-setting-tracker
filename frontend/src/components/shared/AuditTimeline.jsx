/**
 * AuditTimeline.jsx — Visual audit trail for a goal.
 * 
 * Renders like a GitHub commit history — each event is a dot on a vertical
 * line with metadata. Judges can scroll through the full life of a goal.
 */

import { formatDistanceToNow, format } from 'date-fns'
import {
  Plus, CheckCircle, XCircle, Send, Edit2, Trash2,
  Unlock, MessageSquare, Activity, Clock
} from 'lucide-react'

const actionConfig = {
  created: { icon: Plus, color: 'text-brand-400', dot: 'bg-brand-500', label: 'Goal created' },
  updated: { icon: Edit2, color: 'text-slate-400', dot: 'bg-slate-500', label: 'Updated' },
  submitted_for_approval: { icon: Send, color: 'text-amber-400', dot: 'bg-amber-500', label: 'Submitted for review' },
  goal_approved: { icon: CheckCircle, color: 'text-emerald-400', dot: 'bg-emerald-500', label: 'Approved' },
  goal_approvedd: { icon: CheckCircle, color: 'text-emerald-400', dot: 'bg-emerald-500', label: 'Approved' },
  goal_rejected: { icon: XCircle, color: 'text-rose-400', dot: 'bg-rose-500', label: 'Returned for rework' },
  goal_rejectedd: { icon: XCircle, color: 'text-rose-400', dot: 'bg-rose-500', label: 'Returned for rework' },
  deleted: { icon: Trash2, color: 'text-rose-400', dot: 'bg-rose-500', label: 'Deleted' },
  admin_unlocked: { icon: Unlock, color: 'text-amber-400', dot: 'bg-amber-500', label: 'Unlocked by admin' },
  checkin_logged: { icon: Activity, color: 'text-brand-400', dot: 'bg-brand-500', label: 'Achievement logged' },
}

const getConfig = (action) =>
  actionConfig[action] || { icon: Clock, color: 'text-slate-400', dot: 'bg-slate-500', label: action }

export default function AuditTimeline({ events = [], loading = false }) {
  if (loading) {
    return (
      <div className="space-y-4">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="flex gap-4">
            <div className="skeleton w-3 h-3 rounded-full mt-1.5 flex-shrink-0" />
            <div className="flex-1 space-y-2">
              <div className="skeleton h-3 w-32 rounded" />
              <div className="skeleton h-3 w-48 rounded" />
            </div>
          </div>
        ))}
      </div>
    )
  }

  if (events.length === 0) {
    return (
      <div className="text-center py-8 text-sm text-slate-500">
        No history yet.
      </div>
    )
  }

  return (
    <div className="relative">
      {/* Vertical line */}
      <div className="absolute left-[5px] top-2 bottom-2 w-px bg-navy-600/80" />

      <div className="space-y-5">
        {events.map((event, idx) => {
          const cfg = getConfig(event.action)
          const Icon = cfg.icon
          const isLast = idx === events.length - 1

          return (
            <div key={event.id || idx} className="flex gap-4 relative animate-fade-in">
              {/* Dot */}
              <div className={`w-3 h-3 rounded-full ${cfg.dot} ring-2 ring-navy-900 flex-shrink-0 mt-1 z-10`} />

              {/* Content */}
              <div className="flex-1 pb-1">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div>
                    <span className={`text-sm font-medium ${cfg.color}`}>
                      {cfg.label}
                    </span>
                    {event.actor_name && (
                      <span className="text-slate-500 text-sm"> · {event.actor_name}</span>
                    )}
                    {event.actor_role && (
                      <span className="ml-1">
                        <span className="badge-slate text-[10px]">{event.actor_role}</span>
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-slate-600 flex-shrink-0">
                    {event.timestamp
                      ? formatDistanceToNow(new Date(event.timestamp), { addSuffix: true })
                      : '—'}
                  </span>
                </div>

                {/* Show what changed */}
                {event.new_value && typeof event.new_value === 'object' && (
                  <div className="mt-1.5 text-xs text-slate-500 space-y-0.5">
                    {event.new_value.comment && (
                      <p className="italic text-slate-400">"{event.new_value.comment}"</p>
                    )}
                    {event.new_value.status && (
                      <p>Status → <span className="text-slate-300">{event.new_value.status}</span></p>
                    )}
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
