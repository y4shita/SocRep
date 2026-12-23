import React, { useEffect, useRef, useState } from 'react'
import { Bell, CheckCheck, Menu, RefreshCw, Sparkles } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { useAuth } from '../context/AuthContext'
import { settingsApi } from '../services/api'
import { formatRelative } from '../utils/formatters'
import { DateRangePicker } from './DateRangePicker'

export function Header({ onMenuClick, pageTitle, pageSubtitle, showDatePicker = true }) {
  const { user } = useAuth()
  const {
    brands,
    activeBrandId,
    setActiveBrandId,
    notifications,
    unreadCount,
    loadNotifications,
    triggerRefresh,
  } = useApp()
  const navigate = useNavigate()
  const [notifOpen, setNotifOpen] = useState(false)
  const dropdownRef = useRef(null)

  useEffect(() => {
    const handleOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setNotifOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [])

  const markAllRead = async () => {
    try {
      await settingsApi.markAllRead()
      await loadNotifications()
    } catch {
      // ignore
    }
  }

  const openNotification = async (n) => {
    try {
      if (!n.is_read) {
        await settingsApi.markRead(n.id)
        loadNotifications()
      }
    } catch {
      // ignore
    }
    setNotifOpen(false)
    if (n.link) navigate(n.link)
  }

  return (
    <header className="sticky top-0 z-20 px-4 sm:px-7 py-4 bg-soc-surface/90 backdrop-blur-md border-b border-soc-border/60">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onMenuClick}
            className="lg:hidden p-2 rounded-xl bg-soc-card border border-soc-border text-soc-text hover:bg-soc-sidebar"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1 className="font-serif text-xl sm:text-2xl font-semibold text-soc-text truncate">
              {pageTitle || `Welcome back, ${user?.full_name?.split(' ')[0] || 'there'}`}
            </h1>
            {pageSubtitle && (
              <p className="text-xs text-soc-muted mt-0.5 truncate">{pageSubtitle}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Brand Selector */}
          {brands.length > 0 && (
            <div className="relative flex items-center">
              <Sparkles className="w-3.5 h-3.5 text-soc-primary absolute left-3 pointer-events-none" />
              <select
                value={activeBrandId || ''}
                onChange={(e) => setActiveBrandId(Number(e.target.value))}
                className="appearance-none bg-soc-card border border-soc-border rounded-2xl pl-8 pr-8 py-2 text-xs font-semibold text-soc-text shadow-sm focus:outline-none focus:border-soc-primary cursor-pointer"
                aria-label="Select brand"
              >
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} {b.is_demo ? '(Demo)' : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          {showDatePicker && <DateRangePicker />}

          <button
            onClick={triggerRefresh}
            title="Refresh data"
            className="p-2.5 rounded-2xl bg-soc-card border border-soc-border text-soc-muted hover:text-soc-primary hover:border-soc-secondary transition-colors shadow-sm"
            aria-label="Refresh data"
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          {/* Notifications */}
          <div className="relative" ref={dropdownRef}>
            <button
              onClick={() => setNotifOpen((v) => !v)}
              className="relative p-2.5 rounded-2xl bg-soc-card border border-soc-border text-soc-text hover:text-soc-primary hover:border-soc-secondary transition-colors shadow-sm"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-soc-primary text-white text-[10px] font-bold flex items-center justify-center shadow-sm">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 sm:w-96 soc-card shadow-shell z-40 overflow-hidden animate-fade-in">
                <div className="flex items-center justify-between px-4 py-3 border-b border-soc-border/70 bg-soc-sidebar/70">
                  <span className="text-sm font-semibold text-soc-text">Notifications</span>
                  {unreadCount > 0 && (
                    <button
                      onClick={markAllRead}
                      className="inline-flex items-center gap-1 text-xs font-medium text-soc-primary hover:underline"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      Mark all read
                    </button>
                  )}
                </div>
                <div className="max-h-80 overflow-y-auto divide-y divide-soc-border/50">
                  {notifications.length === 0 ? (
                    <div className="py-8 text-center text-xs text-soc-muted">You’re all caught up!</div>
                  ) : (
                    notifications.slice(0, 8).map((n) => (
                      <button
                        key={n.id}
                        onClick={() => openNotification(n)}
                        className={`w-full text-left px-4 py-3 hover:bg-soc-surface/70 transition-colors flex items-start gap-2.5 ${
                          !n.is_read ? 'bg-[#FDF1F6]' : ''
                        }`}
                      >
                        <span
                          className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                            n.level === 'danger'
                              ? 'bg-soc-danger'
                              : n.level === 'warning'
                              ? 'bg-soc-warning'
                              : n.level === 'success'
                              ? 'bg-soc-success'
                              : 'bg-soc-primary'
                          }`}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold text-soc-text truncate">{n.title}</div>
                          <div className="text-[11.5px] text-soc-muted mt-0.5 line-clamp-2">{n.message}</div>
                          <div className="text-[10.5px] text-soc-muted/80 mt-1">{formatRelative(n.created_at)}</div>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Profile chip */}
          <button
            onClick={() => navigate('/settings')}
            className="hidden sm:flex items-center gap-2 pl-1 pr-3 py-1 rounded-full bg-soc-card border border-soc-border hover:border-soc-secondary transition-colors shadow-sm"
          >
            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-[#D94F87] to-[#8F5B9E] text-white text-[11px] font-bold flex items-center justify-center">
              {user?.avatar_initials || 'SR'}
            </div>
            <span className="text-xs font-semibold text-soc-text">{user?.full_name?.split(' ')[0]}</span>
          </button>
        </div>
      </div>
    </header>
  )
}
