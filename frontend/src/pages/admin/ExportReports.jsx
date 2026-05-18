import { useState } from 'react'
import { exportReportApi } from '../../api/client'
import { FileBarChart2, Download, Loader } from 'lucide-react'
import toast from 'react-hot-toast'

export default function ExportReports() {
  const [exporting, setExporting] = useState(false)

  const handleExport = async () => {
    setExporting(true)
    try {
      const res = await exportReportApi()
      const url = window.URL.createObjectURL(new Blob([res.data]))
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', `achievement_report_${new Date().toISOString().slice(0, 10)}.csv`)
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)
      toast.success('Report downloaded!')
    } catch {
      toast.error('Export failed. Try again.')
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <FileBarChart2 size={20} className="text-brand-400" />
          <h1 className="text-xl font-bold text-white">Reports & Export</h1>
        </div>
        <p className="text-sm text-slate-400">Download achievement data for all employees in this cycle.</p>
      </div>

      <div className="card p-6 space-y-4 max-w-lg">
        <h2 className="section-title">Achievement Report (CSV)</h2>
        <p className="text-sm text-slate-400">
          Exports a planned vs actual breakdown for all approved goals across all employees.
          Includes Q1–Q4 actuals, weightage, UoM, and status.
        </p>
        <div className="bg-navy-800 rounded-xl p-3 text-xs text-slate-500 font-mono">
          Employee Name, Department, Thrust Area, Goal Title, UoM, Target, Weightage (%), Status, Q1, Q2, Q3, Q4
        </div>
        <button
          onClick={handleExport}
          disabled={exporting}
          className="btn-primary"
        >
          {exporting
            ? <><Loader size={16} className="animate-spin" /> Generating...</>
            : <><Download size={16} /> Download CSV</>}
        </button>
      </div>
    </div>
  )
}
