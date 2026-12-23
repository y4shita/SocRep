import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { settingsApi } from '../services/api'
import { useAuth } from './AuthContext'

const AppContext = createContext(null)

export function AppProvider({ children }) {
  const { isAuthenticated } = useAuth()
  const [brands, setBrands] = useState([])
  const [activeBrandId, setActiveBrandId] = useState(null)
  const [dateRange, setDateRange] = useState({ mode: '30', days: 30, from: '', to: '' })
  const [notifications, setNotifications] = useState([])
  const [refreshTick, setRefreshTick] = useState(0)

  const loadBrands = useCallback(async () => {
    if (!isAuthenticated) return
    try {
      const list = await settingsApi.brands()
      setBrands(list)
      if (list.length > 0) {
        setActiveBrandId((prev) => (prev && list.some((b) => b.id === prev) ? prev : list[0].id))
      }
    } catch {
      // handled silently on init
    }
  }, [isAuthenticated])

  const loadNotifications = useCallback(async () => {
    if (!isAuthenticated) return
    try {
      const list = await settingsApi.notifications()
      setNotifications(list)
    } catch {
      // ignored
    }
  }, [isAuthenticated])

  useEffect(() => {
    if (isAuthenticated) {
      loadBrands()
      loadNotifications()
    } else {
      setBrands([])
      setActiveBrandId(null)
      setNotifications([])
    }
  }, [isAuthenticated, loadBrands, loadNotifications])

  const activeBrand = useMemo(
    () => brands.find((b) => b.id === activeBrandId) || brands[0] || null,
    [brands, activeBrandId]
  )

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.is_read).length,
    [notifications]
  )

  const dateParams = useMemo(() => {
    const params = {}
    if (activeBrandId) params.brand_id = activeBrandId
    if (dateRange.mode === 'custom' && dateRange.from && dateRange.to) {
      params.date_from = `${dateRange.from}T00:00:00Z`
      params.date_to = `${dateRange.to}T23:59:59Z`
      params.days = 30
    } else {
      params.days = Number(dateRange.days || 30)
    }
    return params
  }, [activeBrandId, dateRange])

  const triggerRefresh = useCallback(() => {
    setRefreshTick((t) => t + 1)
    loadNotifications()
  }, [loadNotifications])

  return (
    <AppContext.Provider
      value={{
        brands,
        activeBrand,
        activeBrandId,
        setActiveBrandId,
        dateRange,
        setDateRange,
        dateParams,
        notifications,
        unreadCount,
        loadBrands,
        loadNotifications,
        refreshTick,
        triggerRefresh,
      }}
    >
      {children}
    </AppContext.Provider>
  )
}

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used within AppProvider')
  return ctx
}
