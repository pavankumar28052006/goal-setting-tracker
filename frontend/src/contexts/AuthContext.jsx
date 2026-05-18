import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { loginApi, getMeApi } from '../api/client'
import toast from 'react-hot-toast'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  // On mount: check if we have a valid stored token
  useEffect(() => {
    const token = localStorage.getItem('aq_token')
    const storedUser = localStorage.getItem('aq_user')
    if (token && storedUser) {
      try {
        setUser(JSON.parse(storedUser))
      } catch {
        localStorage.removeItem('aq_user')
      }
    }
    setLoading(false)
  }, [])

  const login = useCallback(async (email, password) => {
    const res = await loginApi(email, password)
    const { access_token, user: userData } = res.data
    localStorage.setItem('aq_token', access_token)
    localStorage.setItem('aq_user', JSON.stringify(userData))
    setUser(userData)
    return userData
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem('aq_token')
    localStorage.removeItem('aq_user')
    setUser(null)
  }, [])

  // Used by demo role switcher — inject a pre-fetched token + user
  const switchToDemo = useCallback((token, userData) => {
    localStorage.setItem('aq_token', token)
    localStorage.setItem('aq_user', JSON.stringify(userData))
    setUser(userData)
  }, [])

  const value = {
    user,
    loading,
    login,
    logout,
    switchToDemo,
    isEmployee: user?.role === 'employee',
    isManager: user?.role === 'manager',
    isAdmin: user?.role === 'admin',
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
