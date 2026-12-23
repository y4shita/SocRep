import React from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Sparkles } from 'lucide-react'
import { AuthProvider, useAuth } from './context/AuthContext'
import { AppProvider } from './context/AppContext'
import { ToastProvider } from './context/ToastContext'
import { AuthPage } from './pages/AuthPage'
import { OverviewPage } from './pages/OverviewPage'
import { MentionsPage } from './pages/MentionsPage'
import { SentimentPage } from './pages/SentimentPage'
import { AnalyticsPage } from './pages/AnalyticsPage'
import { CompetitorsPage } from './pages/CompetitorsPage'
import { AlertsPage } from './pages/AlertsPage'
import { ReportsPage } from './pages/ReportsPage'
import { SettingsPage } from './pages/SettingsPage'

function FullScreenLoader() {
  return (
    <div className="socrep-backdrop min-h-screen flex items-center justify-center">
      <div className="soc-card px-8 py-6 flex items-center gap-3 shadow-shell">
        <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#D94F87] to-[#8F5B9E] flex items-center justify-center animate-pulse">
          <Sparkles className="w-5 h-5 text-white" />
        </div>
        <div>
          <div className="font-serif text-lg font-semibold text-soc-text">SocRep</div>
          <div className="text-xs text-soc-muted">Loading workspace...</div>
        </div>
      </div>
    </div>
  )
}

function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth()
  if (loading) return <FullScreenLoader />
  if (!isAuthenticated) return <Navigate to="/login" replace />
  return children
}

function AppRoutes() {
  const { isAuthenticated, loading } = useAuth()

  if (loading) return <FullScreenLoader />

  return (
    <Routes>
      <Route
        path="/login"
        element={isAuthenticated ? <Navigate to="/" replace /> : <AuthPage />}
      />
      <Route path="/" element={<ProtectedRoute><OverviewPage /></ProtectedRoute>} />
      <Route path="/mentions" element={<ProtectedRoute><MentionsPage /></ProtectedRoute>} />
      <Route path="/sentiment" element={<ProtectedRoute><SentimentPage /></ProtectedRoute>} />
      <Route path="/analytics" element={<ProtectedRoute><AnalyticsPage /></ProtectedRoute>} />
      <Route path="/competitors" element={<ProtectedRoute><CompetitorsPage /></ProtectedRoute>} />
      <Route path="/alerts" element={<ProtectedRoute><AlertsPage /></ProtectedRoute>} />
      <Route path="/reports" element={<ProtectedRoute><ReportsPage /></ProtectedRoute>} />
      <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <AppProvider>
            <AppRoutes />
          </AppProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  )
}
