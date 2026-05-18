import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import {
  LayoutDashboard, Target, CheckSquare, Users, ShieldAlert,
  Share2, Settings, LogOut, CalendarRange, FileBarChart2,
  UserCog, GitBranch, Zap
} from 'lucide-react'

const employeeNav = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'My Goals' },
  { to: '/checkin', icon: CheckSquare, label: 'Check-in' },
]

const managerNav = [
  { to: '/team', icon: Users, label: 'My Team' },
  { to: '/approvals', icon: Target, label: 'Pending Approvals' },
  { to: '/blind-spots', icon: ShieldAlert, label: 'Blind Spots' },
  { to: '/shared-goals', icon: Share2, label: 'Shared Goals' },
]

const adminNav = [
  { to: '/admin/cycles', icon: CalendarRange, label: 'Goal Cycles' },
  { to: '/admin/users', icon: UserCog, label: 'Users' },
  { to: '/admin/audit', icon: GitBranch, label: 'Audit Trail' },
  { to: '/admin/export', icon: FileBarChart2, label: 'Reports' },
  // Admin also sees manager views
  { to: '/team', icon: Users, label: 'Team View' },
  { to: '/blind-spots', icon: ShieldAlert, label: 'Blind Spots' },
]

export default function Sidebar() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const navItems = user?.role === 'employee' ? employeeNav
    : user?.role === 'manager' ? managerNav
    : adminNav

  const roleColor = user?.role === 'employee' ? 'text-brand-400'
    : user?.role === 'manager' ? 'text-emerald-400'
    : 'text-amber-400'

  const roleLabel = user?.role === 'employee' ? 'Employee'
    : user?.role === 'manager' ? 'Manager'
    : 'Admin / HR'

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <aside className="w-60 flex-shrink-0 bg-navy-800 border-r border-navy-600/60 flex flex-col">
      {/* Logo */}
      <div className="px-5 py-5 border-b border-navy-600/60">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-gradient-brand flex items-center justify-center shadow-glow-brand">
            <Zap size={16} className="text-white" fill="white" />
          </div>
          <div>
            <p className="font-bold text-white text-sm leading-none">AtomQuest</p>
            <p className="text-[10px] text-slate-500 mt-0.5 leading-none">Goal Tracker 1.0</p>
          </div>
        </div>
      </div>

      {/* User info */}
      <div className="px-4 py-4 border-b border-navy-600/40">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-navy-600 border border-navy-500 flex items-center justify-center flex-shrink-0">
            <span className="text-xs font-semibold text-slate-300">
              {user?.name?.split(' ').map(n => n[0]).join('').slice(0, 2)}
            </span>
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-slate-200 truncate">{user?.name}</p>
            <p className={`text-xs font-medium ${roleColor}`}>{roleLabel}</p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {navItems.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              isActive ? 'nav-item-active' : 'nav-item'
            }
          >
            <Icon size={16} className="flex-shrink-0" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      {/* Footer */}
      <div className="px-3 py-3 border-t border-navy-600/40">
        <button
          onClick={handleLogout}
          className="nav-item w-full text-rose-400 hover:text-rose-300 hover:bg-rose-500/10"
        >
          <LogOut size={16} />
          <span>Sign out</span>
        </button>
      </div>
    </aside>
  )
}
