import React from 'react'
import { NavLink } from 'react-router-dom'
import {
  BarChart3,
  Bell,
  FileText,
  HeartPulse,
  LayoutDashboard,
  LogOut,
  MessageSquareHeart,
  Settings,
  Sparkles,
  Users,
  X,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/mentions', label: 'Brand Mentions', icon: MessageSquareHeart },
  { to: '/sentiment', label: 'Sentiment', icon: HeartPulse },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/competitors', label: 'Competitors', icon: Users },
  { to: '/alerts', label: 'Alerts', icon: Bell },
  { to: '/reports', label: 'Reports', icon: FileText },
  { to: '/settings', label: 'Settings', icon: Settings },
]

export function Sidebar({ open, onClose }) {
  const { user, logout } = useAuth()

  const content = (
    <aside className="flex flex-col h-full w-64 bg-soc-sidebar border-r border-soc-border/75 px-4 py-6 select-none">
      {/* Branding */}
      <div className="flex items-center justify-between px-2 mb-7">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#D94F87] to-[#A5589E] flex items-center justify-center shadow-glow">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="font-serif text-xl font-bold tracking-tight text-soc-text leading-none">
              SocRep
            </div>
            <div className="text-[10.5px] font-medium text-soc-muted tracking-wider uppercase mt-1">
              Reputation Suite
            </div>
          </div>
        </div>
        <button
          onClick={onClose}
          className="lg:hidden p-1.5 rounded-xl text-soc-muted hover:bg-soc-surface"
          aria-label="Close sidebar"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1.5 overflow-y-auto pr-1">
        <div className="px-3 mb-2 text-[10.5px] font-semibold uppercase tracking-widest text-soc-muted/80">
          Workspace
        </div>
        {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onClose}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm font-medium transition-all duration-150 ${
                isActive
                  ? 'bg-soc-primary text-white shadow-glow'
                  : 'text-soc-text/80 hover:bg-soc-surface hover:text-soc-text'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Icon className={`w-[18px] h-[18px] ${isActive ? 'text-white' : 'text-soc-muted'}`} />
                <span>{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Profile section */}
      <div className="mt-5 pt-4 border-t border-soc-border/75">
        <div className="flex items-center gap-3 p-2.5 rounded-2xl bg-soc-card border border-soc-border/60">
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#E58FAF] to-[#D94F87] text-white font-semibold text-sm flex items-center justify-center shrink-0">
            {user?.avatar_initials || 'SR'}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold text-soc-text truncate">{user?.full_name || 'User'}</div>
            <div className="text-[11px] text-soc-muted truncate">{user?.role || 'Brand Manager'}</div>
          </div>
          <button
            onClick={logout}
            title="Sign out"
            className="p-2 rounded-xl text-soc-muted hover:text-soc-danger hover:bg-[#FDECEF] transition-colors"
            aria-label="Sign out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  )

  return (
    <>
      {/* Desktop persistent sidebar */}
      <div className="hidden lg:block shrink-0">{content}</div>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#392B35]/35 backdrop-blur-sm"
            onClick={onClose}
          />
          <div className="relative z-10 h-full shadow-shell animate-fade-in">{content}</div>
        </div>
      )}
    </>
  )
}
