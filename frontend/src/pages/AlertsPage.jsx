import React, { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, BellRing, CheckCircle2, ChevronDown, ChevronUp, Radar, Settings2 } from 'lucide-react'
import { DashboardLayout } from '../layouts/DashboardLayout'
import { SeverityBadge, StatusBadge } from '../components/SeverityBadge'
import { SentimentBadge } from '../components/SentimentBadge'
import { EmptyState } from '../components/EmptyState'
import { TableSkeleton } from '../components/LoadingSkeleton'
import { useApp } from '../context/AppContext'
import { useToast } from '../context/ToastContext'
import { alertsApi, getErrorMessage } from '../services/api'
import { formatDateTime } from '../utils/formatters'

export function AlertsPage() {
  const { activeBrandId, refreshTick, triggerRefresh } = useApp()
  const toast = useToast()
  const [alerts, setAlerts] = useState([])
  const [loading, setLoading] = useState(true)
  const [scanning, setScanning] = useState(false)
  const [severityFilter, setSeverityFilter] = useState('All')
  const [statusFilter, setStatusFilter] = useState('All')
  const [expandedId, setExpandedId] = useState(null)

  const fetchAlerts = useCallback(async () => {
    if (!activeBrandId) return
    setLoading(true)
    try {
      const params = { brand_id: activeBrandId }
      if (severityFilter !== 'All') params.severity = severityFilter
      if (statusFilter !== 'All') params.status = statusFilter
      const res = await alertsApi.list(params)
      setAlerts(res)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load alerts.'))
    } finally {
      setLoading(false)
    }
  }, [activeBrandId, severityFilter, statusFilter])

  useEffect(() => {
    fetchAlerts()
  }, [fetchAlerts, refreshTick])

  const runScan = async () => {
    setScanning(true)
    try {
      const res = await alertsApi.check({ brand_id: activeBrandId, window_days: 7 })
      toast.success(res.message)
      fetchAlerts()
      triggerRefresh()
    } catch (err) {
      toast.error(getErrorMessage(err, 'Alert scan failed.'))
    } finally {
      setScanning(false)
    }
  }

  const updateStatus = async (alertId, nextStatus) => {
    try {
      await alertsApi.updateStatus(alertId, nextStatus)
      toast.success(`Alert marked as ${nextStatus}.`)
      fetchAlerts()
      triggerRefresh()
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not update alert status.'))
    }
  }

  const counts = {
    new: alerts.filter((a) => a.status === 'New').length,
    investigating: alerts.filter((a) => a.status === 'Investigating').length,
    resolved: alerts.filter((a) => a.status === 'Resolved').length,
    critical: alerts.filter((a) => a.severity === 'Critical' && a.status !== 'Resolved').length,
  }

  return (
    <DashboardLayout
      title="Alerts & Crisis Monitoring"
      subtitle="Automated threshold detection for negative spikes, volume surges, and watched keywords"
      showDatePicker={false}
    >
      {/* KPI summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'New Alerts', value: counts.new, icon: BellRing, color: 'bg-[#FBE7F0] text-soc-primary' },
          { label: 'Investigating', value: counts.investigating, icon: AlertTriangle, color: 'bg-[#FDF4E4] text-[#8F6422]' },
          { label: 'Resolved', value: counts.resolved, icon: CheckCircle2, color: 'bg-[#E6F6F0] text-[#2D7A61]' },
          { label: 'Open Critical', value: counts.critical, icon: Radar, color: 'bg-[#FDECEF] text-soc-danger' },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="soc-card p-5 flex items-center gap-4">
            <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${color}`}>
              <Icon className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wide text-soc-muted">{label}</div>
              <div className="font-serif text-2xl font-semibold text-soc-text">{value}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Controls */}
      <div className="soc-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="soc-input py-2 w-auto text-xs"
            aria-label="Filter by severity"
          >
            {['All', 'Critical', 'High', 'Medium', 'Low'].map((s) => (
              <option key={s} value={s}>{s === 'All' ? 'All Severities' : s}</option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="soc-input py-2 w-auto text-xs"
            aria-label="Filter by status"
          >
            {['All', 'New', 'Investigating', 'Resolved'].map((s) => (
              <option key={s} value={s}>{s === 'All' ? 'All Statuses' : s}</option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <Link to="/settings?tab=alerts" className="soc-btn-secondary text-xs">
            <Settings2 className="w-3.5 h-3.5" />
            Alert Thresholds
          </Link>
          <button onClick={runScan} disabled={scanning} className="soc-btn-primary text-xs">
            <Radar className="w-3.5 h-3.5" />
            {scanning ? 'Scanning...' : 'Run Alert Check'}
          </button>
        </div>
      </div>

      {/* Alert Cards */}
      <div className="space-y-4">
        {loading ? (
          <div className="soc-card"><TableSkeleton rows={4} /></div>
        ) : alerts.length === 0 ? (
          <div className="soc-card">
            <EmptyState
              icon={CheckCircle2}
              title="No matching alerts"
              description="Everything looks calm under your current filters. Click 'Run Alert Check' to scan recent mentions."
            />
          </div>
        ) : (
          alerts.map((alert) => {
            const expanded = expandedId === alert.id
            return (
              <div key={alert.id} className="soc-card p-5 space-y-3 animate-fade-in">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1.5 flex-1 min-w-[240px]">
                    <div className="flex flex-wrap items-center gap-2">
                      <SeverityBadge severity={alert.severity} />
                      <StatusBadge status={alert.status} />
                      {alert.is_demo && (
                        <span className="px-2 py-0.5 rounded-full bg-[#FDF4E4] text-[#8F6422] text-[10.5px] font-medium">
                          Demo Data
                        </span>
                      )}
                      <span className="text-[11px] text-soc-muted">{formatDateTime(alert.triggered_at)}</span>
                    </div>
                    <h3 className="font-serif text-lg font-semibold text-soc-text">{alert.title}</h3>
                    <p className="text-xs text-soc-text/80 leading-relaxed">{alert.reason}</p>
                  </div>

                  {/* Status workflow buttons */}
                  <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-soc-surface border border-soc-border">
                    {['New', 'Investigating', 'Resolved'].map((st) => (
                      <button
                        key={st}
                        onClick={() => updateStatus(alert.id, st)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all ${
                          alert.status === st
                            ? 'bg-soc-primary text-white shadow-sm'
                            : 'text-soc-muted hover:text-soc-text'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Expandable related mentions */}
                <div className="pt-2 border-t border-soc-border/60 flex items-center justify-between">
                  <button
                    onClick={() => setExpandedId(expanded ? null : alert.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-soc-primary hover:underline"
                  >
                    {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    {alert.related_mentions?.length || 0} related mention(s)
                  </button>
                  {alert.metric_value !== null && alert.threshold_value !== null && (
                    <span className="text-[11px] text-soc-muted">
                      Observed: <strong className="text-soc-text">{alert.metric_value}</strong> · Threshold:{' '}
                      <strong className="text-soc-text">{alert.threshold_value}</strong>
                    </span>
                  )}
                </div>

                {expanded && alert.related_mentions?.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                    {alert.related_mentions.map((m) => (
                      <div key={m.id} className="p-3 rounded-2xl bg-soc-sidebar border border-soc-border/70 text-xs space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-soc-text">{m.username} · {m.platform}</span>
                          <SentimentBadge sentiment={m.sentiment_analysis?.sentiment} size="xs" />
                        </div>
                        <p className="text-soc-text/85 leading-relaxed">{m.text}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>
    </DashboardLayout>
  )
}
