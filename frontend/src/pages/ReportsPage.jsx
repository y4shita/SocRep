import React, { useCallback, useEffect, useState } from 'react'
import { Download, Eye, FileSpreadsheet, FileText, Plus, Trash2 } from 'lucide-react'
import { DashboardLayout } from '../layouts/DashboardLayout'
import { Modal } from '../components/Modal'
import { EmptyState } from '../components/EmptyState'
import { TableSkeleton } from '../components/LoadingSkeleton'
import { useApp } from '../context/AppContext'
import { useToast } from '../context/ToastContext'
import { getErrorMessage, reportsApi } from '../services/api'
import { formatDateShort, formatDateTime, formatFileSize } from '../utils/formatters'

const REPORT_TYPES = [
  { id: 'daily', label: 'Daily Reputation', desc: 'Last 24h KPIs & urgent sentiment signals' },
  { id: 'weekly', label: 'Weekly Reputation', desc: '7-day trends, alerts & platform summary' },
  { id: 'monthly', label: 'Monthly Reputation', desc: '30-day executive overview with charts' },
  { id: 'sentiment', label: 'Sentiment Analysis', desc: 'TextBlob polarity & topic breakdown' },
  { id: 'platform', label: 'Platform Performance', desc: 'Engagement & reach by social channel' },
  { id: 'competitor', label: 'Competitor Comparison', desc: 'Share of voice & benchmark table' },
]

export function ReportsPage() {
  const { activeBrandId, activeBrand, refreshTick } = useApp()
  const toast = useToast()
  const [reports, setReports] = useState([])
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [preview, setPreview] = useState(null)
  const [form, setForm] = useState({
    title: '',
    report_type: 'monthly',
    format: 'pdf',
    days: 30,
  })

  const fetchReports = useCallback(async () => {
    if (!activeBrandId) return
    setLoading(true)
    try {
      const list = await reportsApi.list({ brand_id: activeBrandId })
      setReports(list)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load reports.'))
    } finally {
      setLoading(false)
    }
  }, [activeBrandId])

  useEffect(() => {
    fetchReports()
  }, [fetchReports, refreshTick])

  const handleGenerate = async (e) => {
    e.preventDefault()
    setGenerating(true)
    try {
      const created = await reportsApi.generate({
        brand_id: activeBrandId,
        title: form.title.trim() || undefined,
        report_type: form.report_type,
        format: form.format,
        days: Number(form.days || 30),
      })
      toast.success(`${form.format.toUpperCase()} report generated successfully!`)
      setForm((prev) => ({ ...prev, title: '' }))
      fetchReports()
      setPreview(created)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Report generation failed.'))
    } finally {
      setGenerating(false)
    }
  }

  const handleDownload = async (r) => {
    try {
      const safe = r.title.toLowerCase().replace(/[^a-z0-9]+/g, '_')
      await reportsApi.download(r.id, `${safe}.${r.format}`)
      toast.success('Download started!')
    } catch (err) {
      toast.error(getErrorMessage(err, 'Download failed.'))
    }
  }

  const handleDelete = async (id) => {
    try {
      await reportsApi.remove(id)
      toast.success('Report deleted.')
      if (preview?.id === id) setPreview(null)
      fetchReports()
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not delete report.'))
    }
  }

  return (
    <DashboardLayout
      title="Reports & Exports"
      subtitle="Generate downloadable PDF reputation briefs and structured CSV datasets"
      showDatePicker={false}
    >
      {/* Generator Card */}
      <form onSubmit={handleGenerate} className="soc-card p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-serif text-xl font-semibold text-soc-text">Generate New Report</h2>
            <p className="text-xs text-soc-muted mt-0.5">
              Includes live database KPIs, charts, positive/negative trends, and key executive insights for{' '}
              <strong>{activeBrand?.name}</strong>.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {REPORT_TYPES.map((rt) => {
            const active = form.report_type === rt.id
            return (
              <button
                type="button"
                key={rt.id}
                onClick={() => setForm((prev) => ({ ...prev, report_type: rt.id }))}
                className={`text-left p-4 rounded-2xl border transition-all ${
                  active
                    ? 'border-soc-primary bg-[#FDF0F6] shadow-sm'
                    : 'border-soc-border bg-white/70 hover:bg-soc-sidebar/70'
                }`}
              >
                <div className="text-sm font-semibold text-soc-text">{rt.label}</div>
                <div className="text-[11px] text-soc-muted mt-0.5">{rt.desc}</div>
              </button>
            )
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <label className="sm:col-span-5 text-xs font-medium text-soc-text">
            Custom Title (optional)
            <input
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder={`${activeBrand?.name || 'Brand'} Executive Brief`}
              className="soc-input mt-1"
            />
          </label>
          <label className="sm:col-span-3 text-xs font-medium text-soc-text">
            Lookback Window
            <select
              value={form.days}
              onChange={(e) => setForm({ ...form, days: Number(e.target.value) })}
              className="soc-input mt-1"
            >
              <option value={1}>Last 24 Hours</option>
              <option value={7}>Last 7 Days</option>
              <option value={14}>Last 14 Days</option>
              <option value={30}>Last 30 Days</option>
              <option value={60}>Last 60 Days</option>
            </select>
          </label>
          <label className="sm:col-span-2 text-xs font-medium text-soc-text">
            Format
            <select
              value={form.format}
              onChange={(e) => setForm({ ...form, format: e.target.value })}
              className="soc-input mt-1"
            >
              <option value="pdf">PDF Report</option>
              <option value="csv">CSV Export</option>
            </select>
          </label>
          <button type="submit" disabled={generating} className="sm:col-span-2 soc-btn-primary py-2.5">
            <Plus className="w-4 h-4" />
            {generating ? 'Building...' : 'Generate'}
          </button>
        </div>
      </form>

      {/* Saved Reports History */}
      <div className="soc-card overflow-hidden">
        <div className="px-6 py-4 border-b border-soc-border/70 flex items-center justify-between">
          <h2 className="font-serif text-lg font-semibold text-soc-text">Generated Reports</h2>
          <span className="text-xs text-soc-muted">{reports.length} saved</span>
        </div>

        {loading ? (
          <TableSkeleton rows={4} />
        ) : reports.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="No reports generated yet"
            description="Choose a report type above and click Generate to create your first downloadable PDF or CSV."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-soc-sidebar/80 border-b border-soc-border text-[11px] uppercase tracking-wider text-soc-muted">
                  <th className="px-6 py-3.5">Report</th>
                  <th className="px-4 py-3.5">Type</th>
                  <th className="px-4 py-3.5">Period</th>
                  <th className="px-4 py-3.5">Key Snapshot</th>
                  <th className="px-4 py-3.5">Size</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-soc-border/55">
                {reports.map((r) => (
                  <tr key={r.id} className="hover:bg-soc-sidebar/45 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                            r.format === 'pdf'
                              ? 'bg-[#FCE7F0] text-soc-primary'
                              : 'bg-[#E6F6F0] text-[#2D7A61]'
                          }`}
                        >
                          {r.format === 'pdf' ? <FileText className="w-4 h-4" /> : <FileSpreadsheet className="w-4 h-4" />}
                        </div>
                        <div>
                          <div className="font-semibold text-soc-text">{r.title}</div>
                          <div className="text-[10.5px] text-soc-muted">{formatDateTime(r.created_at)}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <span className="capitalize font-medium text-soc-text">{r.report_type}</span>
                      <span className="ml-1.5 px-1.5 py-0.5 rounded bg-soc-surface text-[10px] uppercase font-bold text-soc-muted">
                        {r.format}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-soc-muted whitespace-nowrap">
                      {formatDateShort(r.date_from)} – {formatDateShort(r.date_to)}
                    </td>
                    <td className="px-4 py-4 text-soc-text/85 whitespace-nowrap">
                      {r.summary?.total_mentions ?? 0} mentions ·{' '}
                      <span className="text-[#2D7A61]">{r.summary?.positive_pct ?? 0}% pos</span>
                    </td>
                    <td className="px-4 py-4 text-soc-muted whitespace-nowrap">{formatFileSize(r.file_size)}</td>
                    <td className="px-6 py-4 text-right whitespace-nowrap">
                      <button
                        onClick={() => setPreview(r)}
                        className="p-1.5 rounded-xl text-soc-muted hover:text-soc-primary hover:bg-soc-surface mr-1"
                        title="Preview insights"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDownload(r)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-soc-primary text-white text-[11px] font-semibold hover:bg-soc-primary-hover mr-1"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download
                      </button>
                      <button
                        onClick={() => handleDelete(r.id)}
                        className="p-1.5 rounded-xl text-soc-muted hover:text-soc-danger hover:bg-[#FDECEF]"
                        title="Delete"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Preview Modal */}
      <Modal
        open={Boolean(preview)}
        onClose={() => setPreview(null)}
        title={preview?.title || 'Report Summary'}
        subtitle={preview ? `${preview.report_type.toUpperCase()} · ${preview.format.toUpperCase()} · ${formatFileSize(preview.file_size)}` : ''}
      >
        {preview && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: 'Mentions', val: preview.summary?.total_mentions ?? 0 },
                { label: 'Positive', val: `${preview.summary?.positive_pct ?? 0}%` },
                { label: 'Negative', val: `${preview.summary?.negative_pct ?? 0}%` },
                { label: 'Eng. Rate', val: `${preview.summary?.engagement_rate ?? 0}%` },
              ].map((s) => (
                <div key={s.label} className="p-3 rounded-2xl bg-soc-sidebar border border-soc-border text-center">
                  <div className="font-serif text-xl font-semibold text-soc-text">{s.val}</div>
                  <div className="text-[10.5px] text-soc-muted">{s.label}</div>
                </div>
              ))}
            </div>
            <div>
              <div className="text-xs font-semibold text-soc-text mb-2">Key Insights</div>
              <ul className="space-y-1.5 text-xs text-soc-text/85 list-disc list-inside leading-relaxed">
                {(preview.summary?.insights || []).map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setPreview(null)} className="soc-btn-secondary">Close</button>
              <button onClick={() => handleDownload(preview)} className="soc-btn-primary">
                <Download className="w-4 h-4" />
                Download {preview.format.toUpperCase()}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </DashboardLayout>
  )
}
