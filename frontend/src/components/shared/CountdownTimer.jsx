/**
 * CountdownTimer.jsx — Live countdown for check-in windows.
 * 
 * Shows days:hours:mins remaining. Updates every minute.
 * When < 2 days: turns amber. When < 6 hours: turns red.
 */

import { useState, useEffect } from 'react'
import { Timer } from 'lucide-react'

function getTimeLeft(deadline) {
  const now = new Date()
  const end = new Date(deadline)
  const diff = end - now

  if (diff <= 0) return { days: 0, hours: 0, minutes: 0, total: 0 }

  const days = Math.floor(diff / (1000 * 60 * 60 * 24))
  const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60))
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))

  return { days, hours, minutes, total: diff }
}

export default function CountdownTimer({ deadline, label = 'Window closes in' }) {
  const [timeLeft, setTimeLeft] = useState(getTimeLeft(deadline))

  useEffect(() => {
    const interval = setInterval(() => {
      setTimeLeft(getTimeLeft(deadline))
    }, 60000) // update every minute
    return () => clearInterval(interval)
  }, [deadline])

  const isUrgent = timeLeft.days < 2
  const isCritical = timeLeft.days === 0 && timeLeft.hours < 6

  const textColor = isCritical ? 'text-rose-400'
    : isUrgent ? 'text-amber-400'
    : 'text-brand-400'

  const bgColor = isCritical ? 'bg-rose-500/10 border-rose-500/30'
    : isUrgent ? 'bg-amber-500/10 border-amber-500/30'
    : 'bg-brand-500/10 border-brand-500/30'

  if (timeLeft.total <= 0) {
    return (
      <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-navy-600/40 border border-navy-500/40 text-sm text-slate-500">
        <Timer size={14} />
        <span>Window closed</span>
      </div>
    )
  }

  return (
    <div className={`flex items-center gap-3 px-4 py-2.5 rounded-xl border ${bgColor} ${textColor}`}>
      <Timer size={15} className="flex-shrink-0" />
      <div>
        <p className="text-xs font-medium opacity-70">{label}</p>
        <div className="flex items-baseline gap-1 font-mono">
          {timeLeft.days > 0 && (
            <span className="text-base font-bold">{timeLeft.days}<span className="text-xs font-normal ml-0.5">d</span></span>
          )}
          <span className="text-base font-bold">{String(timeLeft.hours).padStart(2, '0')}<span className="text-xs font-normal ml-0.5">h</span></span>
          <span className="text-base font-bold">{String(timeLeft.minutes).padStart(2, '0')}<span className="text-xs font-normal ml-0.5">m</span></span>
        </div>
      </div>
    </div>
  )
}
