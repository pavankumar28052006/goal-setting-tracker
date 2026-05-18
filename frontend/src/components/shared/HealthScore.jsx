/**
 * HealthScore.jsx — The Goal Health Score badge.
 * 
 * Shows a colored circular score (0–100) with a hover tooltip explaining
 * why the score is what it is. Intentionally terse — judges will hover.
 */

import { useState } from 'react'
import { Activity } from 'lucide-react'

const getScoreStyle = (score) => {
  if (score === null || score === undefined) {
    return {
      color: 'text-slate-500',
      ring: 'ring-slate-500/30',
      bg: 'bg-slate-500/10',
      label: '—',
      bar: 'bg-slate-500',
    }
  }
  if (score >= 75) return {
    color: 'text-emerald-400',
    ring: 'ring-emerald-500/40',
    bg: 'bg-emerald-500/10',
    label: 'Healthy',
    bar: 'bg-emerald-500',
  }
  if (score >= 50) return {
    color: 'text-amber-400',
    ring: 'ring-amber-500/40',
    bg: 'bg-amber-500/10',
    label: 'Moderate',
    bar: 'bg-amber-500',
  }
  return {
    color: 'text-rose-400',
    ring: 'ring-rose-500/40',
    bg: 'bg-rose-500/10',
    label: 'At Risk',
    bar: 'bg-rose-500',
  }
}

export default function HealthScore({ score, reasoning, size = 'md' }) {
  const [tooltipVisible, setTooltipVisible] = useState(false)
  const style = getScoreStyle(score)

  const sizeMap = {
    sm: { outer: 'w-10 h-10', text: 'text-sm font-bold', label: 'text-[9px]' },
    md: { outer: 'w-14 h-14', text: 'text-lg font-bold', label: 'text-[10px]' },
    lg: { outer: 'w-20 h-20', text: 'text-2xl font-bold', label: 'text-xs' },
  }
  const sz = sizeMap[size] || sizeMap.md

  const circumference = 2 * Math.PI * 20
  const dashOffset = score !== null && score !== undefined
    ? circumference - (score / 100) * circumference
    : circumference

  return (
    <div
      className="relative inline-flex flex-col items-center gap-1 cursor-default"
      onMouseEnter={() => setTooltipVisible(true)}
      onMouseLeave={() => setTooltipVisible(false)}
    >
      {/* Circular progress */}
      <div className={`${sz.outer} relative flex items-center justify-center`}>
        <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 48 48">
          <circle
            cx="24" cy="24" r="20"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            className="text-navy-600"
          />
          <circle
            cx="24" cy="24" r="20"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            strokeLinecap="round"
            className={`${style.color} transition-all duration-700`}
          />
        </svg>
        <span className={`${sz.text} ${style.color} relative z-10`}>
          {score !== null && score !== undefined ? score : '—'}
        </span>
      </div>

      {/* Label below */}
      <span className={`${sz.label} font-medium ${style.color} uppercase tracking-wider`}>
        {style.label}
      </span>

      {/* Tooltip */}
      {tooltipVisible && reasoning && (
        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-3 w-64 z-50 animate-fade-in">
          <div className="card-glass px-3 py-2.5 shadow-card-hover">
            <div className="flex items-center gap-1.5 mb-1.5">
              <Activity size={12} className={style.color} />
              <span className={`text-xs font-semibold ${style.color}`}>Health Score: {score}</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">{reasoning}</p>
          </div>
          {/* Arrow */}
          <div className="flex justify-center">
            <div className="w-2 h-2 bg-navy-700/60 border-b border-r border-white/10 rotate-45 -mt-1" />
          </div>
        </div>
      )}
    </div>
  )
}
