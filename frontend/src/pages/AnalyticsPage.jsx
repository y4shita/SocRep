import React, { useEffect, useState } from 'react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Eye, Heart, MessageCircle, Share2, TrendingUp } from 'lucide-react'
import { DashboardLayout } from '../layouts/DashboardLayout'
import { DemoBanner } from '../components/DemoBanner'
import { ChartSkeleton } from '../components/LoadingSkeleton'
import { EngagementBarChart, PlatformBarChart } from '../components/charts/PlatformBarChart'
import { useApp } from '../context/AppContext'
import { useToast } from '../context/ToastContext'
import { dashboardApi, getErrorMessage } from '../services/api'
import { formatCompact, formatNumber } from '../utils/formatters'

export function AnalyticsPage() {
  const { dateParams, refreshTick } = useApp()
  const toast = useToast()
  const [summary, setSummary] = useState(null)
  const [trends, setTrends] = useState([])
  const [platforms, setPlatforms] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    const load = async () => {
      setLoading(true)
      try {
        const [sRes, tRes, pRes] = await Promise.all([
          dashboardApi.summary(dateParams),
          dashboardApi.trends(dateParams),
          dashboardApi.platforms(dateParams),
        ])
        if (!active) return
        setSummary(sRes)
        setTrends(tRes.series || [])
        setPlatforms(pRes.platforms || [])
      } catch (err) {
        toast.error(getErrorMessage(err, 'Failed to load analytics.'))
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => {
      active = false
    }
  }, [dateParams, refreshTick])

  return (
    <DashboardLayout
      title="Social Media Analytics"
      subtitle="Deep-dive reach, engagement velocity, and channel performance scorecard"
    >
      {summary && <DemoBanner mode={summary.data_mode} />}

      {summary && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Total Reach', value: formatCompact(summary.kpis.total_reach.value), icon: Eye, color: 'bg-[#FCECE6] text-soc-terracotta' },
            { label: 'Total Likes', value: formatCompact(summary.engagement_totals.likes), icon: Heart, color: 'bg-[#FCE7F0] text-soc-primary' },
            { label: 'Total Shares', value: formatCompact(summary.engagement_totals.shares), icon: Share2, color: 'bg-[#F1E8F5] text-soc-plum' },
            { label: 'Total Comments', value: formatCompact(summary.engagement_totals.comments), icon: MessageCircle, color: 'bg-[#E6F6F0] text-[#2D7A61]' },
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
      )}

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <ChartSkeleton />
          <ChartSkeleton />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 soc-card p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="font-serif text-lg font-semibold text-soc-text">Reach & Engagement Velocity</h2>
                  <p className="text-xs text-soc-muted">Daily audience reach progression</p>
                </div>
                <TrendingUp className="w-4 h-4 text-soc-plum" />
              </div>
              <div className="h-64">
                <ResponsiveContainer>
                  <AreaChart data={trends} margin={{ top: 10, right: 12, left: -6, bottom: 0 }}>
                    <defs>
                      <linearGradient id="socReachPlum" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#8F5B9E" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#8F5B9E" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EEDAE4" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#8C7584' }} axisLine={false} tickLine={false} minTickGap={18} />
                    <YAxis tick={{ fontSize: 11, fill: '#8C7584' }} axisLine={false} tickLine={false} tickFormatter={(v) => formatCompact(v)} />
                    <Tooltip formatter={(val) => formatNumber(val)} />
                    <Area type="monotone" dataKey="reach" name="Reach" stroke="#8F5B9E" strokeWidth={2.5} fill="url(#socReachPlum)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-5 soc-card p-6">
              <h2 className="font-serif text-lg font-semibold text-soc-text mb-1">Engagement Rate by Channel</h2>
              <p className="text-xs text-soc-muted mb-4">Total interactions divided by reach (%)</p>
              <div className="h-64">
                <ResponsiveContainer>
                  <BarChart data={platforms} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EEDAE4" vertical={false} />
                    <XAxis dataKey="platform" tick={{ fontSize: 11, fill: '#392B35' }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: '#8C7584' }} axisLine={false} tickLine={false} unit="%" />
                    <Tooltip formatter={(val) => `${val}%`} />
                    <Bar dataKey="engagement_rate" name="Eng. Rate" fill="#E58FAF" radius={[10, 10, 4, 4]} maxBarSize={42} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="soc-card p-6">
              <h2 className="font-serif text-lg font-semibold text-soc-text mb-1">Mentions by Platform</h2>
              <p className="text-xs text-soc-muted mb-4">Channel volume distribution</p>
              <PlatformBarChart data={platforms} height={250} />
            </div>
            <div className="soc-card p-6">
              <h2 className="font-serif text-lg font-semibold text-soc-text mb-1">Interaction Mix</h2>
              <p className="text-xs text-soc-muted mb-4">Likes, shares, and comments per channel</p>
              <EngagementBarChart data={platforms} height={250} />
            </div>
          </div>

          {/* Detailed Scorecard Table */}
          <div className="soc-card overflow-hidden">
            <div className="px-6 py-4 border-b border-soc-border/70">
              <h2 className="font-serif text-lg font-semibold text-soc-text">Platform Performance Scorecard</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-soc-sidebar/80 border-b border-soc-border text-[11px] uppercase tracking-wider text-soc-muted">
                    <th className="px-6 py-3.5">Platform</th>
                    <th className="px-4 py-3.5 text-right">Mentions</th>
                    <th className="px-4 py-3.5 text-right">Positive %</th>
                    <th className="px-4 py-3.5 text-right">Negative %</th>
                    <th className="px-4 py-3.5 text-right">Engagement</th>
                    <th className="px-4 py-3.5 text-right">Reach</th>
                    <th className="px-6 py-3.5 text-right">Eng. Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-soc-border/55">
                  {platforms.map((p) => (
                    <tr key={p.platform} className="hover:bg-soc-sidebar/40 transition-colors">
                      <td className="px-6 py-3.5 font-semibold text-soc-text">{p.platform}</td>
                      <td className="px-4 py-3.5 text-right">{formatNumber(p.mentions)}</td>
                      <td className="px-4 py-3.5 text-right text-[#2D7A61] font-medium">{p.positive_pct}%</td>
                      <td className="px-4 py-3.5 text-right text-[#A2364A] font-medium">{p.negative_pct}%</td>
                      <td className="px-4 py-3.5 text-right">{formatNumber(p.engagement)}</td>
                      <td className="px-4 py-3.5 text-right">{formatCompact(p.reach)}</td>
                      <td className="px-6 py-3.5 text-right font-semibold text-soc-primary">{p.engagement_rate}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </DashboardLayout>
  )
}
