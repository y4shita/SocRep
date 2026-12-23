import React, { useEffect, useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { AlertCircle, BrainCircuit, Info, Sparkles, Wand2 } from 'lucide-react'
import { DashboardLayout } from '../layouts/DashboardLayout'
import { DemoBanner } from '../components/DemoBanner'
import { SentimentBadge } from '../components/SentimentBadge'
import { ChartSkeleton } from '../components/LoadingSkeleton'
import { SentimentDonutChart } from '../components/charts/SentimentDonutChart'
import { SentimentTrendChart } from '../components/charts/SentimentTrendChart'
import { PlatformSentimentChart } from '../components/charts/PlatformBarChart'
import { useApp } from '../context/AppContext'
import { useToast } from '../context/ToastContext'
import { getErrorMessage, sentimentApi } from '../services/api'

export function SentimentPage() {
  const { dateParams, refreshTick } = useApp()
  const toast = useToast()
  const [summary, setSummary] = useState(null)
  const [trends, setTrends] = useState([])
  const [loading, setLoading] = useState(true)

  // Live TextBlob sandbox state
  const [testText, setTestText] = useState(
    'Absolutely love the glow serum, packaging feels luxurious—though shipping took a couple extra days.'
  )
  const [testResult, setTestResult] = useState(null)
  const [analyzing, setAnalyzing] = useState(false)

  useEffect(() => {
    let active = true
    const load = async () => {
      setLoading(true)
      try {
        const [sRes, tRes] = await Promise.all([
          sentimentApi.summary(dateParams),
          sentimentApi.trends(dateParams),
        ])
        if (!active) return
        setSummary(sRes)
        setTrends(tRes.series || [])
      } catch (err) {
        toast.error(getErrorMessage(err, 'Failed to load sentiment analytics.'))
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => {
      active = false
    }
  }, [dateParams, refreshTick])

  const runSandbox = async (e) => {
    e.preventDefault()
    if (!testText.trim()) return
    setAnalyzing(true)
    try {
      const res = await sentimentApi.analyze(testText)
      setTestResult(res)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Sentiment analysis failed.'))
    } finally {
      setAnalyzing(false)
    }
  }

  return (
    <DashboardLayout
      title="Sentiment Analysis"
      subtitle="Polarity, subjectivity, keyword drivers, and transparent TextBlob diagnostics"
    >
      {summary?.is_demo_present && <DemoBanner mode="demo" />}

      {/* Summary Metrics Strip */}
      {summary && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Average Polarity', value: `${summary.totals.avg_polarity >= 0 ? '+' : ''}${summary.totals.avg_polarity}`, hint: 'Range: -1.0 to +1.0' },
            { label: 'Average Subjectivity', value: summary.avg_subjectivity.toFixed(2), hint: '0 = factual · 1 = opinionated' },
            { label: 'Avg. Confidence', value: `${Math.round(summary.avg_confidence * 100)}%`, hint: 'Distance from neutral band' },
            { label: 'Negative Share', value: `${summary.totals.negative_pct}%`, hint: `${summary.totals.negative_count} flagged mentions` },
          ].map((item) => (
            <div key={item.label} className="soc-card p-5">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-soc-muted">{item.label}</div>
              <div className="font-serif text-3xl font-semibold text-soc-text mt-1">{item.value}</div>
              <div className="text-[11px] text-soc-muted mt-1">{item.hint}</div>
            </div>
          ))}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <ChartSkeleton />
          <ChartSkeleton />
        </div>
      ) : summary ? (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 soc-card p-6">
              <h2 className="font-serif text-lg font-semibold text-soc-text mb-1">Distribution</h2>
              <p className="text-xs text-soc-muted mb-4">Positive vs Neutral vs Negative breakdown</p>
              <SentimentDonutChart data={summary.distribution} />
            </div>

            <div className="lg:col-span-7 soc-card p-6">
              <h2 className="font-serif text-lg font-semibold text-soc-text mb-1">Sentiment Over Time</h2>
              <p className="text-xs text-soc-muted mb-4">Daily evolution across all platforms</p>
              <SentimentTrendChart data={trends} height={240} />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-6 soc-card p-6">
              <h2 className="font-serif text-lg font-semibold text-soc-text mb-1">Platform-wise Sentiment</h2>
              <p className="text-xs text-soc-muted mb-4">Compare sentiment composition per social channel</p>
              <PlatformSentimentChart data={summary.platform_sentiment} height={260} />
            </div>

            <div className="lg:col-span-6 soc-card p-6">
              <h2 className="font-serif text-lg font-semibold text-soc-text mb-1">Negative Sentiment Trend</h2>
              <p className="text-xs text-soc-muted mb-4">Isolated negative spikes for crisis monitoring</p>
              <SentimentTrendChart data={trends} height={260} onlyNegative />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Polarity Histogram */}
            <div className="lg:col-span-5 soc-card p-6">
              <h2 className="font-serif text-lg font-semibold text-soc-text mb-1">Polarity Score Histogram</h2>
              <p className="text-xs text-soc-muted mb-4">Distribution across TextBlob polarity bands</p>
              <div className="h-56">
                <ResponsiveContainer>
                  <BarChart data={summary.polarity_histogram} margin={{ top: 8, right: 8, left: -18, bottom: 18 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EEDAE4" vertical={false} />
                    <XAxis
                      dataKey="range"
                      tick={{ fontSize: 9.5, fill: '#8C7584' }}
                      angle={-15}
                      textAnchor="end"
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis tick={{ fontSize: 11, fill: '#8C7584' }} axisLine={false} tickLine={false} allowDecimals={false} />
                    <Tooltip />
                    <Bar dataKey="count" name="Mentions" radius={[8, 8, 2, 2]}>
                      {summary.polarity_histogram.map((b, i) => (
                        <Cell
                          key={i}
                          fill={b.sentiment === 'Positive' ? '#65B89C' : b.sentiment === 'Negative' ? '#D75B70' : '#E7B66F'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Keyword Drivers */}
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="soc-card p-6">
                <h3 className="font-serif text-base font-semibold text-[#2D7A61] mb-3">
                  Top Positive Keywords
                </h3>
                <div className="flex flex-wrap gap-2">
                  {summary.positive_keywords.map((kw) => (
                    <span
                      key={kw.keyword}
                      className="px-3 py-1.5 rounded-full bg-[#E6F6F0] border border-[#65B89C]/35 text-xs font-medium text-[#2D7A61]"
                    >
                      {kw.keyword} <span className="opacity-65 ml-1">{kw.count}</span>
                    </span>
                  ))}
                </div>
              </div>

              <div className="soc-card p-6">
                <h3 className="font-serif text-base font-semibold text-[#A2364A] mb-3">
                  Top Negative Keywords
                </h3>
                <div className="flex flex-wrap gap-2">
                  {summary.negative_keywords.map((kw) => (
                    <span
                      key={kw.keyword}
                      className="px-3 py-1.5 rounded-full bg-[#FDECEF] border border-[#D75B70]/35 text-xs font-medium text-[#A2364A]"
                    >
                      {kw.keyword} <span className="opacity-65 ml-1">{kw.count}</span>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </>
      ) : null}

      {/* Interactive Live Tester + Explanation Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 soc-card p-6">
          <div className="flex items-center gap-2 mb-1">
            <Wand2 className="w-4 h-4 text-soc-primary" />
            <h2 className="font-serif text-lg font-semibold text-soc-text">Live TextBlob Tester</h2>
          </div>
          <p className="text-xs text-soc-muted mb-4">
            Test any post, review, or tweet against the backend Python TextBlob pipeline in real time.
          </p>

          <form onSubmit={runSandbox} className="space-y-3">
            <textarea
              rows={3}
              value={testText}
              onChange={(e) => setTestText(e.target.value)}
              className="soc-input"
              placeholder="Enter text to analyze..."
            />
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex gap-2 flex-wrap">
                {[
                  'Best customer service ever! Super fast delivery.',
                  'Oh great, my package is delayed another week...',
                  'Order arrived in standard cardboard box today.',
                ].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => setTestText(sample)}
                    className="text-[11px] px-2.5 py-1 rounded-full bg-soc-surface text-soc-muted hover:text-soc-primary border border-soc-border/60 transition-colors"
                  >
                    Try sample
                  </button>
                ))}
              </div>
              <button type="submit" disabled={analyzing} className="soc-btn-primary text-xs">
                <Sparkles className="w-3.5 h-3.5" />
                {analyzing ? 'Analyzing...' : 'Analyze Text'}
              </button>
            </div>
          </form>

          {testResult && (
            <div className="mt-4 p-4 rounded-2xl bg-soc-sidebar/80 border border-soc-border space-y-2.5 animate-fade-in">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <SentimentBadge sentiment={testResult.sentiment} confidence={testResult.confidence} />
                <span className="text-xs font-medium text-soc-muted">
                  Topic: <strong className="text-soc-text">{testResult.topic}</strong>
                </span>
              </div>
              <p className="text-xs text-soc-text">{testResult.explanation}</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs pt-1">
                <div className="p-2.5 rounded-xl bg-white border border-soc-border/60">
                  <span className="text-soc-muted block text-[10.5px]">Polarity</span>
                  <strong className="text-soc-text">{testResult.polarity.toFixed(4)}</strong>
                </div>
                <div className="p-2.5 rounded-xl bg-white border border-soc-border/60">
                  <span className="text-soc-muted block text-[10.5px]">Subjectivity</span>
                  <strong className="text-soc-text">{testResult.subjectivity.toFixed(4)}</strong>
                </div>
                <div className="p-2.5 rounded-xl bg-white border border-soc-border/60 col-span-2 sm:col-span-1">
                  <span className="text-soc-muted block text-[10.5px]">Keywords</span>
                  <strong className="text-soc-text">{testResult.keywords.join(', ') || 'None'}</strong>
                </div>
              </div>
              <div className="text-[11px] font-mono text-soc-muted bg-white/80 rounded-xl px-3 py-2 border border-soc-border/50">
                Cleaned: "{testResult.cleaned_text}"
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 soc-card p-6 space-y-4">
          <div className="flex items-center gap-2">
            <BrainCircuit className="w-5 h-5 text-soc-primary" />
            <h2 className="font-serif text-lg font-semibold text-soc-text">How Classification Works</h2>
          </div>

          <ol className="space-y-2 text-xs text-soc-text/85 list-decimal list-inside leading-relaxed">
            <li>Strip URLs, @mentions, emojis, and noisy characters.</li>
            <li>Normalize whitespace and lowercase tokens via Python regex.</li>
            <li>Compute <strong>polarity</strong> (−1.0 to +1.0) and <strong>subjectivity</strong> (0 to 1) with TextBlob.</li>
            <li>Apply transparent threshold rules:</li>
          </ol>

          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#E6F6F0] text-[#2D7A61] font-medium">
              <span>Positive</span>
              <span>Polarity &gt; +0.05</span>
            </div>
            <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#FDF4E4] text-[#8F6422] font-medium">
              <span>Neutral</span>
              <span>−0.05 ≤ Polarity ≤ +0.05</span>
            </div>
            <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#FDECEF] text-[#A2364A] font-medium">
              <span>Negative</span>
              <span>Polarity &lt; −0.05</span>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#FFF6EA] border border-soc-warning/45 flex items-start gap-2.5 text-xs text-[#7D571D]">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-soc-terracotta" />
            <p className="leading-relaxed">
              <strong>Baseline Model Limitation:</strong> TextBlob is a lexicon-based baseline classifier.
              It can misinterpret <em>sarcasm</em> (e.g. “Oh great, delayed again!”), slang, irony, and nuanced brand context.
              Use human review for high-severity alerts.
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-soc-muted">
            <Info className="w-3.5 h-3.5" />
            <span>Every mention stores original text, cleaned text, polarity, subjectivity, and timestamp.</span>
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}
