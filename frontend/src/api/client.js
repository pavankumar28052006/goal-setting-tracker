import axios from 'axios'

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000'

const client = axios.create({
  baseURL: API_BASE,
  timeout: 15000,
})

// Attach token from localStorage to every request
client.interceptors.request.use((config) => {
  const token = localStorage.getItem('aq_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Handle 401 globally — clear token and redirect to login
client.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('aq_token')
      localStorage.removeItem('aq_user')
      window.location.href = '/login'
    }
    return Promise.reject(err)
  }
)

export default client

// ── Auth ─────────────────────────────────────────────────────────────────────
export const loginApi = (email, password) =>
  client.post('/auth/login', { email, password })

export const getMeApi = () => client.get('/auth/me')

export const registerUserApi = (data) => client.post('/auth/register', data)

// ── Goals ─────────────────────────────────────────────────────────────────────
export const getMyGoalsApi = () => client.get('/goals/')
export const createGoalApi = (data) => client.post('/goals/', data)
export const updateGoalApi = (id, data) => client.put(`/goals/${id}`, data)
export const deleteGoalApi = (id) => client.delete(`/goals/${id}`)
export const submitGoalApi = (id) => client.post(`/goals/${id}/submit`)
export const getGoalTimelineApi = (id) => client.get(`/goals/${id}/timeline`)
export const getWeightageStatusApi = () => client.get('/goals/validate/weightage')

// ── Check-ins ─────────────────────────────────────────────────────────────────
export const logCheckinApi = (data) => client.post('/checkins/', data)
export const getGoalCheckinsApi = (goalId) => client.get(`/checkins/goal/${goalId}`)
export const getActiveWindowApi = () => client.get('/checkins/window/active')
export const addManagerCommentApi = (checkinId, comment) =>
  client.post(`/checkins/${checkinId}/comment`, { comment })

// ── Manager ───────────────────────────────────────────────────────────────────
export const getTeamApi = () => client.get('/manager/team')
export const getPendingApprovalsApi = () => client.get('/manager/pending-approvals')
export const approveGoalApi = (goalId, action, comment) =>
  client.post(`/manager/goals/${goalId}/approve`, { action, comment })
export const getBlindSpotsApi = () => client.get('/manager/blind-spots')
export const getEmployeeGoalsApi = (employeeId) =>
  client.get(`/manager/team/${employeeId}/goals`)

// ── Shared Goals ──────────────────────────────────────────────────────────────
export const getSharedGoalsApi = () => client.get('/shared-goals/')
export const createSharedGoalApi = (data) => client.post('/shared-goals/', data)

// ── Admin ─────────────────────────────────────────────────────────────────────
export const getCyclesApi = () => client.get('/admin/cycles')
export const createCycleApi = (data) => client.post('/admin/cycles', data)
export const activateCycleApi = (id) => client.put(`/admin/cycles/${id}/activate`)
export const unlockGoalApi = (id, reason) =>
  client.post(`/admin/goals/${id}/unlock`, null, { params: { reason } })
export const getAuditLogsApi = (params) => client.get('/admin/audit-logs', { params })
export const exportReportApi = () => client.get('/admin/reports/export', { responseType: 'blob' })
export const getAdminDashboardApi = () => client.get('/admin/dashboard')
export const getAllUsersApi = () => client.get('/admin/users')

// ── Notifications ─────────────────────────────────────────────────────────────
export const getNotificationsApi = () => client.get('/notifications/')
export const markReadApi = (id) => client.post(`/notifications/${id}/read`)
export const markAllReadApi = () => client.post('/notifications/read-all')
export const getUnreadCountApi = () => client.get('/notifications/unread-count')
