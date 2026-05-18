import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './contexts/AuthContext'
import RoleSwitcher from './components/demo/RoleSwitcher'

// Auth
import LoginPage from './pages/auth/LoginPage'

// Employee
import EmployeeDashboard from './pages/employee/Dashboard'
import GoalCreate from './pages/employee/GoalCreate'
import GoalDetail from './pages/employee/GoalDetail'
import CheckInPage from './pages/employee/CheckIn'

// Manager
import TeamDashboard from './pages/manager/TeamDashboard'
import GoalReview from './pages/manager/GoalReview'
import BlindSpotPanel from './pages/manager/BlindSpotPanel'
import SharedGoalsPage from './pages/manager/SharedGoals'

// Admin
import CycleManagement from './pages/admin/CycleManagement'
import AuditLogPage from './pages/admin/AuditLog'
import ExportReports from './pages/admin/ExportReports'
import UserManagement from './pages/admin/UserManagement'

// Layout
import AppLayout from './components/layout/AppLayout'


function RequireAuth({ children, roles }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="min-h-screen bg-navy-900 flex items-center justify-center"><div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" /></div>
  if (!user) return <Navigate to="/login" replace />
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />
  return children
}


export default function App() {
  const { user } = useAuth()

  // Default redirect based on role
  const defaultRoute = user
    ? user.role === 'employee' ? '/dashboard'
      : user.role === 'manager' ? '/team'
      : '/admin'
    : '/login'

  return (
    <>
      <Routes>
        <Route path="/login" element={<LoginPage />} />

        {/* Employee routes */}
        <Route path="/" element={<RequireAuth roles={['employee']}><AppLayout /></RequireAuth>}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<EmployeeDashboard />} />
          <Route path="goals/new" element={<GoalCreate />} />
          <Route path="goals/:id" element={<GoalDetail />} />
          <Route path="checkin" element={<CheckInPage />} />
        </Route>

        {/* Shared manager + admin routes (both roles can access these) */}
        <Route path="/" element={<RequireAuth roles={['manager', 'admin']}><AppLayout /></RequireAuth>}>
          <Route path="team" element={<TeamDashboard />} />
          <Route path="team/:employeeId" element={<GoalReview />} />
          <Route path="approvals" element={<GoalReview approvalMode />} />
          <Route path="blind-spots" element={<BlindSpotPanel />} />
          <Route path="shared-goals" element={<SharedGoalsPage />} />
        </Route>


        {/* Admin routes */}
        <Route path="/admin" element={<RequireAuth roles={['admin']}><AppLayout /></RequireAuth>}>
          <Route index element={<Navigate to="/admin/cycles" replace />} />
          <Route path="cycles" element={<CycleManagement />} />
          <Route path="audit" element={<AuditLogPage />} />
          <Route path="export" element={<ExportReports />} />
          <Route path="users" element={<UserManagement />} />
        </Route>

        {/* Catch-all */}
        <Route path="*" element={<Navigate to={defaultRoute} replace />} />
      </Routes>

      {/* Demo role switcher — always visible */}
      <RoleSwitcher />
    </>
  )
}
