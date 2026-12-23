import React, { useCallback, useEffect, useState } from 'react'
import { Info, Plus, Trash2, Trophy } from 'lucide-react'
import { DashboardLayout } from '../layouts/DashboardLayout'
import { Modal } from '../components/Modal'
import { ChartSkeleton } from '../components/LoadingSkeleton'
import { CompetitorSentimentChart, CompetitorSovChart } from '../components/charts/CompetitorComparisonChart'
import { useApp } from '../context/AppContext'
import { useToast } from '../context/ToastContext'
import { competitorsApi, getErrorMessage } from '../services/api'
import { formatCompact, formatNumber } from '../utils/formatters'

export function CompetitorsPage() {
  const { activeBrandId, dateRange, refreshTick } = useApp()
  const toast = useToast()
  const [data, setData] = useState({ comparison: [], total_market_mentions: 0, is_demo_note: '' })
  const [loading, setLoading] = useState(true)
  const [addOpen, setAddOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    name: '',
    handle: '',
    industry: 'Beauty & Skincare',
    description: '',
    total_mentions: '',
    positive_pct: '',
    negative_pct: '',
    total_engagement: '',
  })

  const fetchComparison = useCallback(async () => {
    if (!activeBrandId) return
    setLoading(true)
    try {
      const res = await competitorsApi.compare({
        brand_id: activeBrandId,
        days: Number(dateRange.days || 30),
      })
      setData(res)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load competitor analysis.'))
    } finally {
      setLoading(false)
    }
  }, [activeBrandId, dateRange.days])

  useEffect(() => {
    fetchComparison()
  }, [fetchComparison, refreshTick])

  const handleAdd = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      await competitorsApi.create({
        brand_id: activeBrandId,
        name: form.name,
        handle: form.handle,
        industry: form.industry,
        description: form.description,
        total_mentions: form.total_mentions ? Number(form.total_mentions) : undefined,
        positive_pct: form.positive_pct ? Number(form.positive_pct) : undefined,
        negative_pct: form.negative_pct ? Number(form.negative_pct) : undefined,
        total_engagement: form.total_engagement ? Number(form.total_engagement) : undefined,
      })
      toast.success(`Added competitor ${form.name}.`)
      setAddOpen(false)
      setForm({
        name: '',
        handle: '',
        industry: 'Beauty & Skincare',
        description: '',
        total_mentions: '',
        positive_pct: '',
        negative_pct: '',
        total_engagement: '',
      })
      fetchComparison()
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not add competitor.'))
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id, name) => {
    try {
      await competitorsApi.remove(id)
      toast.success(`Removed ${name}.`)
      fetchComparison()
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not remove competitor.'))
    }
  }

  return (
    <DashboardLayout
      title="Competitor Analysis"
      subtitle="Compare Share of Voice, sentiment health, and engagement against market rivals"
      showDatePicker={false}
    >
      {/* Honest sample data note */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl border border-soc-warning/45 bg-[#FFF8EB] text-xs text-[#7D571D]">
        <div className="flex items-center gap-2">
          <Info className="w-4 h-4 shrink-0 text-soc-terracotta" />
          <span>
            {data.is_demo_note ||
              'Competitor benchmarks use clearly labeled sample data because third-party private API access is not connected.'}
          </span>
        </div>
        <button onClick={() => setAddOpen(true)} className="soc-btn-primary py-1.5 px-3.5 text-xs">
          <Plus className="w-3.5 h-3.5" />
          Add Competitor
        </button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <ChartSkeleton />
          <ChartSkeleton />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-6 soc-card p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="font-serif text-lg font-semibold text-soc-text">Share of Voice</h2>
                  <p className="text-xs text-soc-muted">
                    Total market conversation pool: {formatNumber(data.total_market_mentions)} mentions
                  </p>
                </div>
                <Trophy className="w-4 h-4 text-soc-primary" />
              </div>
              <CompetitorSovChart data={data.comparison} height={275} />
            </div>

            <div className="lg:col-span-6 soc-card p-6">
              <div className="mb-4">
                <h2 className="font-serif text-lg font-semibold text-soc-text">Sentiment Benchmark</h2>
                <p className="text-xs text-soc-muted">Positive vs Negative sentiment percentage side-by-side</p>
              </div>
              <CompetitorSentimentChart data={data.comparison} height={275} />
            </div>
          </div>

          <div className="soc-card overflow-hidden">
            <div className="px-6 py-4 border-b border-soc-border/70 flex items-center justify-between">
              <h2 className="font-serif text-lg font-semibold text-soc-text">Competitor Comparison Table</h2>
              <span className="text-xs text-soc-muted">{data.comparison.length} brands tracked</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-soc-sidebar/80 border-b border-soc-border text-[11px] uppercase tracking-wider text-soc-muted">
                    <th className="px-6 py-3.5">Brand</th>
                    <th className="px-4 py-3.5 text-right">Mentions</th>
                    <th className="px-4 py-3.5 text-right">Share of Voice</th>
                    <th className="px-4 py-3.5 text-right">Positive %</th>
                    <th className="px-4 py-3.5 text-right">Negative %</th>
                    <th className="px-4 py-3.5 text-right">Engagement</th>
                    <th className="px-4 py-3.5 text-right">Reach</th>
                    <th className="px-6 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-soc-border/55">
                  {data.comparison.map((row) => (
                    <tr
                      key={row.id}
                      className={
                        row.is_own_brand
                          ? 'bg-[#FDF0F6] font-medium'
                          : 'hover:bg-soc-sidebar/45 transition-colors'
                      }
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-soc-text">{row.name}</span>
                          {row.is_own_brand && (
                            <span className="px-2 py-0.5 rounded-full bg-soc-primary text-white text-[10px] font-semibold">
                              You
                            </span>
                          )}
                          {row.is_demo && !row.is_own_brand && (
                            <span className="px-2 py-0.5 rounded-full bg-[#FDF4E4] text-[#8F6422] text-[10px] font-medium">
                              Sample
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-soc-muted mt-0.5">{row.handle || '—'}</div>
                      </td>
                      <td className="px-4 py-4 text-right">{formatNumber(row.total_mentions)}</td>
                      <td className="px-4 py-4 text-right">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-soc-surface text-soc-primary font-semibold">
                          {row.share_of_voice}%
                        </span>
                      </td>
                      <td className="px-4 py-4 text-right text-[#2D7A61] font-semibold">{row.positive_pct}%</td>
                      <td className="px-4 py-4 text-right text-[#A2364A] font-semibold">{row.negative_pct}%</td>
                      <td className="px-4 py-4 text-right">{formatNumber(row.total_engagement)}</td>
                      <td className="px-4 py-4 text-right">{formatCompact(row.total_reach)}</td>
                      <td className="px-6 py-4 text-right">
                        {!row.is_own_brand ? (
                          <button
                            onClick={() => handleDelete(row.id, row.name)}
                            className="p-1.5 rounded-xl text-soc-muted hover:text-soc-danger hover:bg-[#FDECEF]"
                            title="Remove competitor"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        ) : (
                          <span className="text-[11px] text-soc-muted">Primary</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Add Competitor Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add Competitor Brand"
        subtitle="Leave metric fields blank to generate clearly labeled sample benchmarks"
      >
        <form onSubmit={handleAdd} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <label className="text-xs font-medium text-soc-text">
              Competitor Name
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. GlowCraft Beauty"
                className="soc-input mt-1"
              />
            </label>
            <label className="text-xs font-medium text-soc-text">
              Social Handle
              <input
                value={form.handle}
                onChange={(e) => setForm({ ...form, handle: e.target.value })}
                placeholder="@glowcraft"
                className="soc-input mt-1"
              />
            </label>
          </div>

          <label className="block text-xs font-medium text-soc-text">
            Short Description
            <input
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Direct category competitor..."
              className="soc-input mt-1"
            />
          </label>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <label className="text-xs font-medium text-soc-text">
              Mentions
              <input
                type="number"
                min={0}
                value={form.total_mentions}
                onChange={(e) => setForm({ ...form, total_mentions: e.target.value })}
                placeholder="Auto"
                className="soc-input mt-1"
              />
            </label>
            <label className="text-xs font-medium text-soc-text">
              Positive %
              <input
                type="number"
                min={0}
                max={100}
                step="0.1"
                value={form.positive_pct}
                onChange={(e) => setForm({ ...form, positive_pct: e.target.value })}
                placeholder="Auto"
                className="soc-input mt-1"
              />
            </label>
            <label className="text-xs font-medium text-soc-text">
              Negative %
              <input
                type="number"
                min={0}
                max={100}
                step="0.1"
                value={form.negative_pct}
                onChange={(e) => setForm({ ...form, negative_pct: e.target.value })}
                placeholder="Auto"
                className="soc-input mt-1"
              />
            </label>
            <label className="text-xs font-medium text-soc-text">
              Engagement
              <input
                type="number"
                min={0}
                value={form.total_engagement}
                onChange={(e) => setForm({ ...form, total_engagement: e.target.value })}
                placeholder="Auto"
                className="soc-input mt-1"
              />
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAddOpen(false)} className="soc-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="soc-btn-primary">
              {saving ? 'Adding...' : 'Add Competitor'}
            </button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  )
}
