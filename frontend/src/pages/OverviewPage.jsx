import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bell,
  Eye,
  Heart,
  MessageSquare,
  Smile,
  ThumbsDown,
  TrendingUp,
} from 'lucide-react'
import { DashboardLayout } from '../layouts/DashboardLayout'
import { KpiCard } from '../components/KpiCard'
import { DemoBanner } from '../components/DemoBanner'
import { SentimentBadge } from '../components/SentimentBadge'
import { SeverityBadge, StatusBadge } from '../components/SeverityBadge'
import { ChartSkeleton, KpiSkeletonGrid } from '../components/LoadingSkeleton'
import { EmptyState } from '../components/EmptyState'
import { SentimentDonutChart } from '../components/charts/SentimentDonutChart'
import { MentionsAreaChart } from '../components/charts/MentionsAreaChart'
import { SentimentTrendChart } from '../components/charts/SentimentTrendChart'
import { EngagementBarChart, PlatformBarChart } from '../components/charts/PlatformBarChart'
import { useApp } from '../context/AppContext'
import { useAuth } from '../context/AuthContext'
import { dashboardApi, getErrorMessage } from '../services/api'
import { formatCompact, formatNumber, formatRelative } from '../utils/formatters'

export function OverviewPage() {
  const { user } = useAuth()
  const { dateParams, activeBrand, refreshTick } = useApp()
  const [summary, setSummary] = useState(null)
  const [trends, setTrends] = useState([])
  const [platforms, setPlatforms] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    const load = async () => {
      setLoading(true)
      setError('')
      try {
        const [sumRes, trendRes, platRes] = await Promise.all([
          dashboardApi.summary(dateParams),
          dashboardApi.trends(dateParams),
          dashboardApi.platforms(dateParams),
        ])
        if (!active) return
        setSummary(sumRes)
        setTrends(trendRes.series || [])
        setPlatforms(platRes.platforms || [])
      } catch (err) {
        if (active) setError(getErrorMessage(err, 'Failed to load dashboard overview.'))
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => {
      active = false
    }
  }, [dateParams, refreshTick])

  const firstName = user?.full_name?.split(' ')[0] || 'there'

  return (
    <DashboardLayout
      title={`Good day, ${firstName}`}
      subtitle={`Reputation overview for ${activeBrand?.name || 'your brand'} · Live API data`}
    >
      {summary && <DemoBanner mode={summary.data_mode} />}

      {error && (
        <div className="soc-card p-5 border-soc-danger/40 bg-[#FFF2F4] text-sm text-[#9E243B] flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* 6 KPI Cards */}
      {loading ? (
        <KpiSkeletonGrid count={6} />
      ) : summary ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 animate-fade-in">
          <KpiCard
            title="Total Mentions"
            value={formatNumber(summary.kpis.total_mentions.value)}
            change={summary.kpis.total_mentions.change_pct}
            subtitle={`vs ${formatNumber(summary.kpis.total_mentions.previous)} previous period`}
            icon={MessageSquare}
            accent="primary"
          />
          <KpiCard
            title="Positive Sentiment"
            value={`${summary.kpis.positive_sentiment.value}%`}
            change={summary.kpis.positive_sentiment.change_pct}
            changeSuffix=" pp"
            subtitle={`${formatNumber(summary.kpis.positive_sentiment.count)} positive posts`}
            icon={Smile}
            accent="success"
          />
          <KpiCard
            title="Negative Sentiment"
            value={`${summary.kpis.negative_sentiment.value}%`}
            change={summary.kpis.negative_sentiment.change_pct}
            changeSuffix=" pp"
            invertTrend
            subtitle={`${formatNumber(summary.kpis.negative_sentiment.count)} negative posts`}
            icon={ThumbsDown}
            accent="danger"
          />
          <KpiCard
            title="Engagement Rate"
            value={`${summary.kpis.engagement_rate.value}%`}
            change={summary.kpis.engagement_rate.change_pct}
            changeSuffix=" pp"
            subtitle={`${formatCompact(summary.kpis.engagement_rate.total_engagement)} total interactions`}
            icon={Heart}
            accent="plum"
          />
          <KpiCard
            title="Total Reach"
            value={formatCompact(summary.kpis.total_reach.value)}
            change={summary.kpis.total_reach.change_pct}
            subtitle={`vs ${formatCompact(summary.kpis.total_reach.previous)} previous period`}
            icon={Eye}
            accent="terracotta"
          />
          <KpiCard
            title="Active Alerts"
            value={summary.kpis.active_alerts.value}
            change={summary.kpis.active_alerts.change_pct}
            invertTrend
            subtitle="Open reputation warnings"
            icon={Bell}
            accent="warning"
          />
        </div>
      ) : null}

      {/* Primary Charts Row */}
      {loading ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-7"><ChartSkeleton height="h-64" /></div>
          <div className="xl:col-span-5"><ChartSkeleton height="h-64" /></div>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-7 soc-card p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-serif text-lg font-semibold text-soc-text">Mentions Over Time</h2>
                <p className="text-xs text-soc-muted">Daily conversation volume across all tracked channels</p>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-soc-surface text-[11px] font-medium text-soc-primary">
                <TrendingUp className="w-3.5 h-3.5" />
                Volume
              </span>
            </div>
            <MentionsAreaChart data={trends} height={265} />
          </div>

          <div className="xl:col-span-5 soc-card p-6">
            <div className="mb-4">
              <h2 className="font-serif text-lg font-semibold text-soc-text">Sentiment Distribution</h2>
              <p className="text-xs text-soc-muted">Classified via Python TextBlob polarity thresholds</p>
            </div>
            <SentimentDonutChart data={summary?.sentiment_distribution || []} />
          </div>
        </div>
      )}

      {/* Secondary Charts Row */}
      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <ChartSkeleton />
          <ChartSkeleton />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-12 soc-card p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-serif text-lg font-semibold text-soc-text">Sentiment Trends</h2>
                <p className="text-xs text-soc-muted">Positive, neutral, and negative mention progression</p>
              </div>
              <Link to="/sentiment" className="text-xs font-semibold text-soc-primary hover:underline inline-flex items-center gap-1">
                Deep Dive <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <SentimentTrendChart data={trends} height={260} />
          </div>

          <div className="lg:col-span-6 soc-card p-6">
            <div className="mb-4">
              <h2 className="font-serif text-lg font-semibold text-soc-text">Platform-wise Mentions</h2>
              <p className="text-xs text-soc-muted">Distribution across X, Instagram, Facebook, YouTube & Pinterest</p>
            </div>
            <PlatformBarChart data={platforms} height={250} />
          </div>

          <div className="lg:col-span-6 soc-card p-6">
            <div className="mb-4">
              <h2 className="font-serif text-lg font-semibold text-soc-text">Engagement Comparison</h2>
              <p className="text-xs text-soc-muted">Likes, shares, and comments stacked by platform</p>
            </div>
            <EngagementBarChart data={platforms} height={250} />
          </div>
        </div>
      )}

      {/* Bottom Intelligence Grid */}
      {!loading && summary && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Recent Mentions */}
          <div className="lg:col-span-7 soc-card p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-serif text-lg font-semibold text-soc-text">Recent Brand Mentions</h2>
              <Link to="/mentions" className="text-xs font-semibold text-soc-primary hover:underline inline-flex items-center gap-1">
                View All <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            {summary.recent_mentions.length === 0 ? (
              <EmptyState title="No mentions in this period" description="Try expanding the date range or importing a CSV dataset." />
            ) : (
              <div className="space-y-3">
                {summary.recent_mentions.slice(0, 5).map((m) => (
                  <div
                    key={m.id}
                    className="p-3.5 rounded-2xl bg-soc-sidebar/60 border border-soc-border/60 hover:border-soc-secondary transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap mb-1.5">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-soc-text">{m.username}</span>
                        <span className="px-2 py-0.5 rounded-full bg-white border border-soc-border text-[10.5px] font-medium text-soc-muted">
                          {m.platform}
                        </span>
                        <span className="text-[11px] text-soc-muted">{formatRelative(m.posted_at)}</span>
                      </div>
                      <SentimentBadge sentiment={m.sentiment} confidence={m.confidence} size="xs" />
                    </div>
                    <p className="text-xs text-soc-text/85 leading-relaxed line-clamp-2">{m.text}</p>
                    <div className="flex items-center gap-4 mt-2 text-[11px] text-soc-muted">
                      <span>{m.likes} likes</span>
                      <span>{m.shares} shares</span>
                      <span>{m.comments} comments</span>
                      <span className="ml-auto font-medium text-soc-text/70">{m.topic}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right Column: Negative Reviews + Keywords + Topics */}
          <div className="lg:col-span-5 space-y-5">
            <div className="soc-card p-6">
              <div className="flex items-center justify-between mb-3.5">
                <h2 className="font-serif text-lg font-semibold text-soc-text">Latest Negative Reviews</h2>
                <Link to="/mentions?sentiment=Negative" className="text-xs font-semibold text-soc-danger hover:underline">
                  Filter
                </Link>
              </div>
              {summary.latest_negative_reviews.length === 0 ? (
                <p className="text-xs text-soc-muted py-4">No negative mentions in this range.</p>
              ) : (
                <div className="space-y-2.5">
                  {summary.latest_negative_reviews.slice(0, 3).map((m) => (
                    <div key={m.id} className="p-3 rounded-2xl bg-[#FFF2F4] border border-soc-danger/25">
                      <div className="flex items-center justify-between text-[11px] mb-1">
                        <span className="font-semibold text-[#9E243B]">{m.username} · {m.platform}</span>
                        <span className="text-[#9E243B]/75">{m.polarity.toFixed(2)}</span>
                      </div>
                      <p className="text-xs text-soc-text/85 line-clamp-2">{m.text}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="soc-card p-6">
              <h2 className="font-serif text-lg font-semibold text-soc-text mb-3">Trending Keywords</h2>
              <div className="flex flex-wrap gap-2">
                {summary.trending_keywords.length === 0 ? (
                  <span className="text-xs text-soc-muted">No keywords yet.</span>
                ) : (
                  summary.trending_keywords.map((kw) => {
                    const cls =
                      kw.sentiment === 'Positive'
                        ? 'bg-[#E6F6F0] text-[#2D7A61] border-[#65B89C]/35'
                        : kw.sentiment === 'Negative'
                        ? 'bg-[#FDECEF] text-[#A2364A] border-[#D75B70]/35'
                        : 'bg-soc-surface text-soc-text border-soc-border'
                    return (
                      <Link
                        key={kw.keyword}
                        to={`/mentions?keyword=${encodeURIComponent(kw.keyword)}`}
                        className={`px-3 py-1.5 rounded-full border text-xs font-medium hover:scale-[1.03] transition-transform ${cls}`}
                      >
                        #{kw.keyword} <span className="opacity-65 ml-0.5">{kw.count}</span>
                      </Link>
                    )
                  })
                )}
              </div>
            </div>
          </div>

          {/* Topics */}
          <div className="lg:col-span-4 soc-card p-6">
            <h2 className="font-serif text-lg font-semibold text-soc-text mb-3.5">Most Discussed Topics</h2>
            <div className="space-y-3">
              {summary.most_discussed_topics.map((t) => (
                <div key={t.topic}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-medium text-soc-text">{t.topic}</span>
                    <span className="text-soc-muted">{t.count} ({t.share_pct}%)</span>
                  </div>
                  <div className="h-2 rounded-full bg-soc-surface overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#D94F87] to-[#8F5B9E]"
                      style={{ width: `${Math.min(100, t.share_pct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Top Platforms */}
          <div className="lg:col-span-4 soc-card p-6">
            <h2 className="font-serif text-lg font-semibold text-soc-text mb-3.5">Top-Performing Platforms</h2>
            <div className="space-y-2.5">
              {summary.top_platforms.map((p, idx) => (
                <div
                  key={p.platform}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl bg-soc-sidebar/70 border border-soc-border/50"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="w-6 h-6 rounded-full bg-soc-primary/15 text-soc-primary text-xs font-bold flex items-center justify-center">
                      {idx + 1}
                    </span>
                    <div>
                      <div className="text-xs font-semibold text-soc-text">{p.platform}</div>
                      <div className="text-[11px] text-soc-muted">{p.mentions} mentions</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-semibold text-soc-text">{formatCompact(p.engagement)} eng.</div>
                    <div className="text-[11px] text-[#2D7A61]">{p.positive_pct}% positive</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Recent Alerts */}
          <div className="lg:col-span-4 soc-card p-6">
            <div className="flex items-center justify-between mb-3.5">
              <h2 className="font-serif text-lg font-semibold text-soc-text">Recent Alerts</h2>
              <Link to="/alerts" className="text-xs font-semibold text-soc-primary hover:underline">
                Manage
              </Link>
            </div>
            {summary.recent_alerts.length === 0 ? (
              <div className="flex items-center gap-2 text-xs text-soc-muted py-4">
                <Activity className="w-4 h-4 text-soc-success" />
                No active crisis alerts right now.
              </div>
            ) : (
              <div className="space-y-2.5">
                {summary.recent_alerts.slice(0, 4).map((a) => (
                  <div key={a.id} className="p-3 rounded-2xl bg-soc-sidebar/70 border border-soc-border/60 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <SeverityBadge severity={a.severity} />
                      <StatusBadge status={a.status} />
                    </div>
                    <div className="text-xs font-semibold text-soc-text line-clamp-1">{a.title}</div>
                    <div className="text-[11px] text-soc-muted">{formatRelative(a.triggered_at)}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </DashboardLayout>
  )
}
