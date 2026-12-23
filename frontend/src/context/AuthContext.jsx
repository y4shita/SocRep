import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { authApi } from '../services/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('socrep_user')
      return saved ? JSON.parse(saved) : null
    } catch {
      return null
    }
  })
  const [loading, setLoading] = useState(true)

  const refreshUser = useCallback(async () => {
    const token = localStorage.getItem('socrep_token')
    if (!token) {
      setUser(null)
      setLoading(false)
      return
    }
    try {
      const me = await authApi.me()
      setUser(me)
      localStorage.setItem('socrep_user', JSON.stringify(me))
    } catch {
      localStorage.removeItem('socrep_token')
      localStorage.removeItem('socrep_user')
      setUser(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refreshUser()
    const onUnauthorized = () => {
      setUser(null)
    }
    window.addEventListener('socrep:unauthorized', onUnauthorized)
    return () => window.removeEventListener('socrep:unauthorized', onUnauthorized)
  }, [refreshUser])

  const login = async (email, password) => {
    const data = await authApi.login({ email, password })
    localStorage.setItem('socrep_token', data.access_token)
    localStorage.setItem('socrep_user', JSON.stringify(data.user))
    setUser(data.user)
    return data.user
  }

  const register = async (payload) => {
    const data = await authApi.register(payload)
    localStorage.setItem('socrep_token', data.access_token)
    localStorage.setItem('socrep_user', JSON.stringify(data.user))
    setUser(data.user)
    return data.user
  }

  const logout = () => {
    localStorage.removeItem('socrep_token')
    localStorage.removeItem('socrep_user')
    setUser(null)
  }

  const updateLocalUser = (nextUser) => {
    setUser(nextUser)
    localStorage.setItem('socrep_user', JSON.stringify(nextUser))
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        loading,
        login,
        register,
        logout,
        refreshUser,
        updateLocalUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
