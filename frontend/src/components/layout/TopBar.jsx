import { useState, useEffect } from 'react'
import { Bell, Clock } from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'
import { getNotificationsApi, markAllReadApi, getUnreadCountApi } from '../../api/client'
import { formatDistanceToNow } from 'date-fns'

export default function TopBar() {
  const { user } = useAuth()
  const [notifOpen, setNotifOpen] = useState(false)
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)

  useEffect(() => {
    fetchUnread()
  }, [])

  const fetchUnread = async () => {
    try {
      const res = await getUnreadCountApi()
      setUnreadCount(res.data.count)
    } catch {}
  }

  const openNotifications = async () => {
    setNotifOpen(!notifOpen)
    if (!notifOpen) {
      try {
        const res = await getNotificationsApi()
        setNotifications(res.data)
        setUnreadCount(0)
      } catch {}
    }
  }

  const markAll = async () => {
    await markAllReadApi()
    setNotifications(prev => prev.map(n => ({ ...n, read: true })))
  }

  const typeColor = {
    goal_approved: 'text-emerald-400',
    goal_rejected: 'text-rose-400',
    goal_submitted: 'text-brand-400',
    checkin_logged: 'text-amber-400',
    goal_unlocked: 'text-amber-400',
  }

  return (
    <header className="h-14 bg-navy-800/80 backdrop-blur-sm border-b border-navy-600/60 flex items-center justify-between px-6 flex-shrink-0">
      <div className="flex items-center gap-2">
        <Clock size={14} className="text-slate-500" />
        <span className="text-xs text-slate-500">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span>
      </div>

      <div className="flex items-center gap-3">
        {/* Notification bell */}
        <div className="relative">
          <button
            onClick={openNotifications}
            className="relative p-2 rounded-xl hover:bg-navy-600 transition-colors text-slate-400 hover:text-white"
          >
            <Bell size={18} />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-rose-500 text-[10px] font-bold text-white flex items-center justify-center leading-none">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 top-12 w-80 card shadow-card-hover z-50 animate-slide-up overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b border-navy-600/60">
                <span className="text-sm font-semibold text-slate-200">Notifications</span>
                <button onClick={markAll} className="text-xs text-brand-400 hover:text-brand-300">
                  Mark all read
                </button>
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-navy-600/40">
                {notifications.length === 0 ? (
                  <div className="py-8 text-center text-sm text-slate-500">Nothing new.</div>
                ) : (
                  notifications.map((n) => (
                    <div key={n.id} className={`px-4 py-3 hover:bg-navy-600/30 transition-colors ${!n.read ? 'bg-brand-500/5' : ''}`}>
                      <p className={`text-xs font-medium ${typeColor[n.type] || 'text-slate-400'} mb-0.5`}>
                        {n.type?.replace(/_/g, ' ')}
                      </p>
                      <p className="text-sm text-slate-300 leading-snug">{n.message}</p>
                      <p className="text-xs text-slate-500 mt-1">
                        {n.created_at ? formatDistanceToNow(new Date(n.created_at), { addSuffix: true }) : ''}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User chip */}
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-navy-700 border border-navy-600/60">
          <div className="w-6 h-6 rounded-full bg-navy-500 flex items-center justify-center">
            <span className="text-[10px] font-bold text-slate-300">
              {user?.name?.split(' ').map(n => n[0]).join('').slice(0, 2)}
            </span>
          </div>
          <span className="text-sm text-slate-300 font-medium">{user?.name?.split(' ')[0]}</span>
        </div>
      </div>
    </header>
  )
}
