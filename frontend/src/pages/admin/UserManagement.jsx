import { useState, useEffect } from 'react'
import { getAllUsersApi, registerUserApi } from '../../api/client'
import { UserCog, Plus, Search } from 'lucide-react'
import toast from 'react-hot-toast'

const roleBadge = {
  employee: 'badge-brand',
  manager: 'badge-emerald',
  admin: 'badge-amber',
}

export default function UserManagement() {
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'employee', department: '', manager_id: '' })

  useEffect(() => {
    getAllUsersApi()
      .then(res => setUsers(res.data))
      .catch(() => toast.error('Failed to load users'))
      .finally(() => setLoading(false))
  }, [])

  const handleCreate = async (e) => {
    e.preventDefault()
    setCreating(true)
    try {
      await registerUserApi({
        name: form.name,
        email: form.email,
        password: form.password,
        role: form.role,
        department: form.department || null,
        manager_id: form.manager_id || null,
      })
      toast.success(`User ${form.name} created.`)
      setShowForm(false)
      const res = await getAllUsersApi()
      setUsers(res.data)
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to create user')
    } finally {
      setCreating(false)
    }
  }

  const filtered = users.filter(u =>
    u.name.toLowerCase().includes(search.toLowerCase()) ||
    u.email.toLowerCase().includes(search.toLowerCase()) ||
    (u.department || '').toLowerCase().includes(search.toLowerCase())
  )

  const managers = users.filter(u => u.role === 'manager')

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="skeleton h-8 w-48 rounded-xl" />
        <div className="skeleton h-64 rounded-2xl" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <UserCog size={20} className="text-brand-400" />
            <h1 className="text-xl font-bold text-white">Users</h1>
          </div>
          <p className="text-sm text-slate-400">{users.length} accounts · {users.filter(u => u.role === 'employee').length} employees</p>
        </div>
        <button onClick={() => setShowForm(!showForm)} className="btn-primary">
          <Plus size={16} /> Add User
        </button>
      </div>

      {/* Create user form */}
      {showForm && (
        <form onSubmit={handleCreate} className="card p-6 space-y-4 animate-slide-up">
          <h2 className="section-title">New User</h2>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Name</label>
              <input className="input" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} required />
            </div>
            <div>
              <label className="label">Email</label>
              <input type="email" className="input" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} required />
            </div>
            <div>
              <label className="label">Password</label>
              <input type="password" className="input" value={form.password} onChange={e => setForm(p => ({ ...p, password: e.target.value }))} required minLength={6} />
            </div>
            <div>
              <label className="label">Role</label>
              <select className="select" value={form.role} onChange={e => setForm(p => ({ ...p, role: e.target.value }))}>
                <option value="employee">Employee</option>
                <option value="manager">Manager</option>
                <option value="admin">Admin / HR</option>
              </select>
            </div>
            <div>
              <label className="label">Department</label>
              <input className="input" value={form.department} onChange={e => setForm(p => ({ ...p, department: e.target.value }))} placeholder="e.g. Sales & Revenue" />
            </div>
            {form.role === 'employee' && (
              <div>
                <label className="label">Manager</label>
                <select className="select" value={form.manager_id} onChange={e => setForm(p => ({ ...p, manager_id: e.target.value }))}>
                  <option value="">No manager assigned</option>
                  {managers.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                </select>
              </div>
            )}
          </div>
          <div className="flex gap-3">
            <button type="submit" disabled={creating} className="btn-primary">
              {creating ? <div className="w-4 h-4 border border-white/30 border-t-white rounded-full animate-spin" /> : 'Create User'}
            </button>
            <button type="button" onClick={() => setShowForm(false)} className="btn-secondary">Cancel</button>
          </div>
        </form>
      )}

      {/* Search */}
      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
        <input
          className="input pl-9"
          placeholder="Search by name, email, or department..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>

      {/* Users table */}
      <div className="card overflow-hidden">
        <table className="w-full">
          <thead className="bg-navy-800/60">
            <tr>
              <th className="table-header">Name</th>
              <th className="table-header">Email</th>
              <th className="table-header">Role</th>
              <th className="table-header">Department</th>
              <th className="table-header">Manager</th>
              <th className="table-header">Completion Rate</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map(user => {
              const mgr = users.find(u => u.id === user.manager_id)
              return (
                <tr key={user.id} className="table-row">
                  <td className="table-cell">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-full bg-navy-600 flex items-center justify-center flex-shrink-0">
                        <span className="text-[10px] font-bold text-slate-300">
                          {user.name.split(' ').map(n => n[0]).join('').slice(0, 2)}
                        </span>
                      </div>
                      <span className="text-sm text-slate-200 font-medium">{user.name}</span>
                    </div>
                  </td>
                  <td className="table-cell text-slate-400 text-xs">{user.email}</td>
                  <td className="table-cell">
                    <span className={`badge ${roleBadge[user.role] || 'badge-slate'} text-[11px]`}>{user.role}</span>
                  </td>
                  <td className="table-cell text-slate-400 text-xs">{user.department || '—'}</td>
                  <td className="table-cell text-slate-400 text-xs">{mgr?.name || '—'}</td>
                  <td className="table-cell">
                    <div className="flex items-center gap-2">
                      <div className="progress-bar w-16 flex-shrink-0">
                        <div
                          className="progress-fill bg-brand-500"
                          style={{ width: `${(user.historical_completion_rate || 0) * 100}%` }}
                        />
                      </div>
                      <span className="text-xs text-slate-400">{Math.round((user.historical_completion_rate || 0) * 100)}%</span>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
