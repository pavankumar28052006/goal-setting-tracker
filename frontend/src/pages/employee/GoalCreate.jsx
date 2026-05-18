import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { createGoalApi, getWeightageStatusApi } from '../../api/client'
import { ArrowLeft, Info, Scale } from 'lucide-react'
import toast from 'react-hot-toast'

const THRUST_AREAS = [
  'Revenue Growth',
  'Customer Success',
  'Team Development',
  'Process Improvement',
  'Innovation & R&D',
  'Compliance & Risk',
  'Market Expansion',
  'Operational Efficiency',
]

const UOM_OPTIONS = [
  { value: 'numeric', label: 'Numeric', description: 'Plain number target (e.g. revenue, units, calls)' },
  { value: 'percent', label: 'Percentage (%)', description: 'Measured as a percentage (e.g. NPS, growth rate)' },
  { value: 'timeline', label: 'Timeline', description: 'Deadline-based — did they finish before the due date?' },
  { value: 'zero_based', label: 'Zero-based', description: 'Lower is better — score is 100% if achievement = 0' },
]

export default function GoalCreate() {
  const navigate = useNavigate()
  const [weightageStatus, setWeightageStatus] = useState(null)
  const [form, setForm] = useState({
    thrust_area: '',
    title: '',
    description: '',
    uom_type: 'numeric',
    target: '',
    weightage: '',
    deadline: '',
  })
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    getWeightageStatusApi()
      .then(res => setWeightageStatus(res.data))
      .catch(() => {})
  }, [])

  const set = (key, value) => {
    setForm(prev => ({ ...prev, [key]: value }))
    setErrors(prev => ({ ...prev, [key]: '' }))
  }

  const validate = () => {
    const errs = {}
    if (!form.thrust_area) errs.thrust_area = 'Pick a thrust area'
    if (!form.title.trim()) errs.title = 'Give this goal a clear title'
    if (!form.description.trim()) errs.description = 'Describe what achieving this means in practice'
    if (!form.target || isNaN(form.target) || Number(form.target) <= 0) errs.target = 'Target must be a positive number'
    if (!form.weightage || isNaN(form.weightage)) errs.weightage = 'Enter a weightage'
    else if (Number(form.weightage) < 10) errs.weightage = 'Minimum weightage is 10%'
    else if (Number(form.weightage) > 100) errs.weightage = 'Can\'t exceed 100%'
    if (form.uom_type === 'timeline' && !form.deadline) errs.deadline = 'Timeline goals need a deadline'
    
    // Weightage ceiling check
    if (weightageStatus && Number(form.weightage) > 0) {
      const newTotal = weightageStatus.total_weightage + Number(form.weightage)
      if (newTotal > 100) {
        errs.weightage = `This would bring total to ${newTotal}% — only ${weightageStatus.remaining}% left to allocate.`
      }
    }
    return errs
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length) { setErrors(errs); return }

    setSubmitting(true)
    try {
      const payload = {
        thrust_area: form.thrust_area,
        title: form.title,
        description: form.description,
        uom_type: form.uom_type,
        target: Number(form.target),
        weightage: Number(form.weightage),
        deadline: form.deadline || null,
      }
      await createGoalApi(payload)
      toast.success('Goal created and saved as draft.')
      navigate('/dashboard')
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to create goal')
    } finally {
      setSubmitting(false)
    }
  }

  const projectedTotal = weightageStatus
    ? weightageStatus.total_weightage + (Number(form.weightage) || 0)
    : null

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center gap-4">
        <button onClick={() => navigate(-1)} className="btn-ghost p-2">
          <ArrowLeft size={18} />
        </button>
        <div>
          <h1 className="text-xl font-bold text-white">Add a goal</h1>
          <p className="text-sm text-slate-400">It goes into draft until you submit it for review.</p>
        </div>
      </div>

      {/* Weightage tracker */}
      {weightageStatus !== null && (
        <div className="card p-4 flex items-center gap-4">
          <Scale size={18} className="text-amber-400 flex-shrink-0" />
          <div className="flex-1">
            <div className="flex justify-between text-xs text-slate-400 mb-1">
              <span>Current total weightage</span>
              <span className={projectedTotal > 100 ? 'text-rose-400 font-bold' : 'text-slate-300'}>
                {weightageStatus.total_weightage}%
                {form.weightage && ` + ${form.weightage || 0}% = ${projectedTotal}%`}
              </span>
            </div>
            <div className="progress-bar">
              <div className="progress-fill bg-amber-500" style={{ width: `${Math.min(weightageStatus.total_weightage, 100)}%`, opacity: 0.5 }} />
              {form.weightage && (
                <div
                  className={`progress-fill ${projectedTotal > 100 ? 'bg-rose-500' : 'bg-brand-500'} -mt-1.5`}
                  style={{ width: `${Math.min(Number(form.weightage), 100)}%`, marginLeft: `${weightageStatus.total_weightage}%`, maxWidth: `${100 - weightageStatus.total_weightage}%` }}
                />
              )}
            </div>
            <p className="text-xs text-slate-600 mt-1">
              {weightageStatus.goal_count} goals · {weightageStatus.remaining}% remaining
            </p>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="card p-6 space-y-5">
        {/* Thrust area */}
        <div>
          <label className="label">Thrust Area *</label>
          <select
            value={form.thrust_area}
            onChange={(e) => set('thrust_area', e.target.value)}
            className={`select ${errors.thrust_area ? 'input-error' : ''}`}
          >
            <option value="">Select a thrust area</option>
            {THRUST_AREAS.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
          {errors.thrust_area && <p className="text-rose-400 text-xs mt-1">{errors.thrust_area}</p>}
        </div>

        {/* Title */}
        <div>
          <label className="label">Goal Title *</label>
          <input
            type="text"
            value={form.title}
            onChange={(e) => set('title', e.target.value)}
            className={`input ${errors.title ? 'input-error' : ''}`}
            placeholder="e.g. Achieve ₹40L in new client revenue"
            maxLength={100}
          />
          {errors.title && <p className="text-rose-400 text-xs mt-1">{errors.title}</p>}
        </div>

        {/* Description */}
        <div>
          <label className="label">Description *</label>
          <textarea
            value={form.description}
            onChange={(e) => set('description', e.target.value)}
            className={`textarea ${errors.description ? 'input-error' : ''}`}
            placeholder="Describe what you're trying to achieve and how you'll measure it..."
            rows={3}
          />
          {errors.description && <p className="text-rose-400 text-xs mt-1">{errors.description}</p>}
        </div>

        {/* UoM */}
        <div>
          <label className="label">Unit of Measurement (UoM) *</label>
          <div className="grid grid-cols-2 gap-2">
            {UOM_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => set('uom_type', opt.value)}
                className={`p-3 rounded-xl text-left border transition-all ${
                  form.uom_type === opt.value
                    ? 'bg-brand-500/20 border-brand-500/50 text-brand-300'
                    : 'bg-navy-800 border-navy-600/60 text-slate-400 hover:border-navy-500'
                }`}
              >
                <p className="text-sm font-semibold">{opt.label}</p>
                <p className="text-xs opacity-70 mt-0.5 leading-tight">{opt.description}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Target + Weightage */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Target *</label>
            <input
              type="number"
              value={form.target}
              onChange={(e) => set('target', e.target.value)}
              className={`input ${errors.target ? 'input-error' : ''}`}
              placeholder={form.uom_type === 'percent' ? 'e.g. 85' : 'e.g. 4000000'}
              min="0"
              step="any"
            />
            {errors.target && <p className="text-rose-400 text-xs mt-1">{errors.target}</p>}
          </div>
          <div>
            <label className="label">Weightage (%) *</label>
            <input
              type="number"
              value={form.weightage}
              onChange={(e) => set('weightage', e.target.value)}
              className={`input ${errors.weightage ? 'input-error' : ''}`}
              placeholder="e.g. 30"
              min="10"
              max="100"
              step="5"
            />
            {errors.weightage && <p className="text-rose-400 text-xs mt-1">{errors.weightage}</p>}
          </div>
        </div>

        {/* Deadline (only for timeline) */}
        {form.uom_type === 'timeline' && (
          <div>
            <label className="label">Deadline *</label>
            <input
              type="date"
              value={form.deadline}
              onChange={(e) => set('deadline', e.target.value)}
              className={`input ${errors.deadline ? 'input-error' : ''}`}
            />
            {errors.deadline && <p className="text-rose-400 text-xs mt-1">{errors.deadline}</p>}
          </div>
        )}

        {/* Rules reminder */}
        <div className="alert-info text-xs">
          <Info size={14} className="flex-shrink-0 mt-0.5" />
          <span>
            Rules: Min 10% weightage per goal · Max 8 goals · Total must sum to exactly 100% before submitting.
          </span>
        </div>

        {/* Submit */}
        <div className="flex items-center gap-3 pt-2">
          <button type="submit" disabled={submitting} className="btn-primary flex-1 justify-center py-3">
            {submitting ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : 'Save as Draft'}
          </button>
          <button type="button" onClick={() => navigate(-1)} className="btn-secondary px-6 py-3">
            Cancel
          </button>
        </div>
      </form>
    </div>
  )
}
