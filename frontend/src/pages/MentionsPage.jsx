import React, { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Eye,
  Heart,
  MessageCircle,
  Plus,
  Search,
  Share2,
  Trash2,
  Upload,
  Sparkles,
  FileSpreadsheet,
} from 'lucide-react'
import { DashboardLayout } from '../layouts/DashboardLayout'
import { SentimentBadge } from '../components/SentimentBadge'
import { Pagination } from '../components/Pagination'
import { Modal } from '../components/Modal'
import { EmptyState } from '../components/EmptyState'
import { TableSkeleton } from '../components/LoadingSkeleton'
import { DemoBanner } from '../components/DemoBanner'
import { useApp } from '../context/AppContext'
import { useToast } from '../context/ToastContext'
import { getErrorMessage, mentionsApi } from '../services/api'
import { formatDateTime, formatNumber } from '../utils/formatters'

const PLATFORMS = ['All', 'X', 'Instagram', 'Facebook', 'YouTube', 'Pinterest']
const SENTIMENTS = ['All', 'Positive', 'Neutral', 'Negative']

export function MentionsPage() {
  const { activeBrandId, refreshTick, triggerRefresh } = useApp()
  const toast = useToast()
  const [searchParams] = useSearchParams()
  const fileInputRef = useRef(null)

  const [filters, setFilters] = useState({
    search: '',
    platform: 'All',
    sentiment: searchParams.get('sentiment') || 'All',
    keyword: searchParams.get('keyword') || '',
    date_from: '',
    date_to: '',
    sort_by: 'posted_at',
    sort_order: 'desc',
  })
  const [page, setPage] = useState(1)
  const [data, setData] = useState({ items: [], total: 0, total_pages: 1, is_demo_present: false })
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState(null)
  const [addOpen, setAddOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [newMention, setNewMention] = useState({
    username: '',
    platform: 'X',
    text: '',
    likes: 12,
    shares: 3,
    comments: 4,
    reach: 450,
  })

  const fetchMentions = useCallback(async () => {
    if (!activeBrandId) return
    setLoading(true)
    try {
      const params = {
        brand_id: activeBrandId,
        page,
        page_size: 12,
        sort_by: filters.sort_by,
        sort_order: filters.sort_order,
      }
      if (filters.search.trim()) params.search = filters.search.trim()
      if (filters.platform !== 'All') params.platform = filters.platform
      if (filters.sentiment !== 'All') params.sentiment = filters.sentiment
      if (filters.keyword.trim()) params.keyword = filters.keyword.trim()
      if (filters.date_from) params.date_from = `${filters.date_from}T00:00:00Z`
      if (filters.date_to) params.date_to = `${filters.date_to}T23:59:59Z`

      const res = await mentionsApi.list(params)
      setData(res)
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to fetch mentions.'))
    } finally {
      setLoading(false)
    }
  }, [activeBrandId, page, filters])

  useEffect(() => {
    const timer = setTimeout(fetchMentions, 180)
    return () => clearTimeout(timer)
  }, [fetchMentions, refreshTick])

  const updateFilter = (key, val) => {
    setPage(1)
    setFilters((prev) => ({ ...prev, [key]: val }))
  }

  const handleAddMention = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      await mentionsApi.create({
        ...newMention,
        brand_id: activeBrandId,
        likes: Number(newMention.likes || 0),
        shares: Number(newMention.shares || 0),
        comments: Number(newMention.comments || 0),
        reach: Number(newMention.reach || 0),
      })
      toast.success('Mention added and analyzed with TextBlob!')
      setAddOpen(false)
      setNewMention({ username: '', platform: 'X', text: '', likes: 12, shares: 3, comments: 4, reach: 450 })
      fetchMentions()
      triggerRefresh()
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not add mention.'))
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id) => {
    try {
      await mentionsApi.remove(id)
      toast.success('Mention removed.')
      if (selected?.id === id) setSelected(null)
      fetchMentions()
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not delete mention.'))
    }
  }

  const handleCsvUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    try {
      const res = await mentionsApi.importCsv(file, activeBrandId)
      toast.success(res.message || `Imported ${res.imported} mentions!`)
      setImportOpen(false)
      fetchMentions()
      triggerRefresh()
    } catch (err) {
      toast.error(getErrorMessage(err, 'CSV import failed.'))
    } finally {
      setUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const downloadTemplate = () => {
    const sample =
      'username,platform,text,posted_at,likes,shares,comments,reach\n' +
      '@alex.morgan,X,"Loved the fast shipping and premium packaging!",2026-12-20T10:30:00Z,84,19,12,1850\n' +
      '@nina_b,Instagram,"Delivery was delayed and support still has not replied.",2026-12-21T14:15:00Z,14,6,18,920\n'
    const blob = new Blob([sample], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'socrep_import_template.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <DashboardLayout
      title="Brand Mentions"
      subtitle="Monitor, filter, inspect, add, and CSV-import social media conversations"
      showDatePicker={false}
    >
      {data.is_demo_present && <DemoBanner mode="demo" compact />}

      {/* Toolbar */}
      <div className="soc-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 text-soc-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => updateFilter('search', e.target.value)}
              placeholder="Search mentions, @usernames, or topics..."
              className="soc-input pl-10"
            />
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button onClick={() => setImportOpen(true)} className="soc-btn-secondary">
              <Upload className="w-4 h-4" />
              Import CSV
            </button>
            <button onClick={() => setAddOpen(true)} className="soc-btn-primary">
              <Plus className="w-4 h-4" />
              Add Mention
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <select
            value={filters.platform}
            onChange={(e) => updateFilter('platform', e.target.value)}
            className="soc-input py-2 text-xs"
            aria-label="Filter by platform"
          >
            {PLATFORMS.map((p) => (
              <option key={p} value={p}>
                {p === 'All' ? 'All Platforms' : p}
              </option>
            ))}
          </select>

          <select
            value={filters.sentiment}
            onChange={(e) => updateFilter('sentiment', e.target.value)}
            className="soc-input py-2 text-xs"
            aria-label="Filter by sentiment"
          >
            {SENTIMENTS.map((s) => (
              <option key={s} value={s}>
                {s === 'All' ? 'All Sentiments' : s}
              </option>
            ))}
          </select>

          <input
            type="text"
            value={filters.keyword}
            onChange={(e) => updateFilter('keyword', e.target.value)}
            placeholder="Filter keyword (e.g. refund)"
            className="soc-input py-2 text-xs"
          />

          <input
            type="date"
            value={filters.date_from}
            onChange={(e) => updateFilter('date_from', e.target.value)}
            className="soc-input py-2 text-xs"
            aria-label="From date"
          />

          <input
            type="date"
            value={filters.date_to}
            onChange={(e) => updateFilter('date_to', e.target.value)}
            className="soc-input py-2 text-xs"
            aria-label="To date"
          />

          <select
            value={`${filters.sort_by}:${filters.sort_order}`}
            onChange={(e) => {
              const [sb, so] = e.target.value.split(':')
              setPage(1)
              setFilters((prev) => ({ ...prev, sort_by: sb, sort_order: so }))
            }}
            className="soc-input py-2 text-xs"
            aria-label="Sort mentions"
          >
            <option value="posted_at:desc">Newest First</option>
            <option value="posted_at:asc">Oldest First</option>
            <option value="engagement_count:desc">Highest Engagement</option>
            <option value="likes:desc">Most Likes</option>
            <option value="reach:desc">Highest Reach</option>
            <option value="polarity:asc">Most Negative First</option>
            <option value="polarity:desc">Most Positive First</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="soc-card overflow-hidden">
        {loading ? (
          <TableSkeleton rows={7} />
        ) : data.items.length === 0 ? (
          <EmptyState
            title="No mentions match your filters"
            description="Try clearing a filter, importing a CSV file, or adding a brand mention manually."
            action={
              <button
                onClick={() =>
                  setFilters({
                    search: '',
                    platform: 'All',
                    sentiment: 'All',
                    keyword: '',
                    date_from: '',
                    date_to: '',
                    sort_by: 'posted_at',
                    sort_order: 'desc',
                  })
                }
                className="soc-btn-secondary text-xs"
              >
                Clear All Filters
              </button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-soc-sidebar/80 border-b border-soc-border text-[11px] uppercase tracking-wider text-soc-muted font-semibold">
                  <th className="px-5 py-3.5">Author & Channel</th>
                  <th className="px-4 py-3.5">Mention</th>
                  <th className="px-4 py-3.5">Sentiment</th>
                  <th className="px-4 py-3.5">Engagement</th>
                  <th className="px-4 py-3.5">Date</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-soc-border/55 text-xs">
                {data.items.map((m) => (
                  <tr
                    key={m.id}
                    className="hover:bg-soc-sidebar/45 transition-colors cursor-pointer"
                    onClick={() => setSelected(m)}
                  >
                    <td className="px-5 py-4 align-top whitespace-nowrap">
                      <div className="font-semibold text-soc-text">{m.username}</div>
                      <div className="flex items-center gap-1.5 mt-1">
                        <span className="px-2 py-0.5 rounded-full bg-white border border-soc-border text-[10.5px] font-medium text-soc-muted">
                          {m.platform}
                        </span>
                        {m.is_demo ? (
                          <span className="px-1.5 py-0.5 rounded-full bg-[#FDF4E4] text-[#8F6422] text-[10px] font-medium">
                            Demo
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.5 rounded-full bg-[#E6F6F0] text-[#2D7A61] text-[10px] font-medium">
                            {m.source}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-4 align-top max-w-md">
                      <p className="text-soc-text/90 leading-relaxed line-clamp-2">{m.text}</p>
                      <div className="flex flex-wrap gap-1.5 mt-1.5">
                        <span className="text-[10.5px] text-soc-primary font-medium">{m.topic}</span>
                        {(m.keywords || []).slice(0, 3).map((kw) => (
                          <span key={kw} className="text-[10.5px] text-soc-muted">
                            #{kw}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-4 align-top whitespace-nowrap">
                      <SentimentBadge
                        sentiment={m.sentiment_analysis?.sentiment}
                        confidence={m.sentiment_analysis?.confidence}
                      />
                      <div className="text-[10.5px] text-soc-muted mt-1">
                        Polarity: {m.sentiment_analysis?.polarity?.toFixed(2) ?? '0.00'}
                      </div>
                    </td>
                    <td className="px-4 py-4 align-top whitespace-nowrap">
                      <div className="font-semibold text-soc-text">{formatNumber(m.engagement_count)} total</div>
                      <div className="flex items-center gap-2.5 text-[11px] text-soc-muted mt-1">
                        <span className="inline-flex items-center gap-1"><Heart className="w-3 h-3" />{m.likes}</span>
                        <span className="inline-flex items-center gap-1"><Share2 className="w-3 h-3" />{m.shares}</span>
                        <span className="inline-flex items-center gap-1"><MessageCircle className="w-3 h-3" />{m.comments}</span>
                      </div>
                    </td>
                    <td className="px-4 py-4 align-top whitespace-nowrap text-soc-muted">
                      {formatDateTime(m.posted_at)}
                    </td>
                    <td
                      className="px-5 py-4 align-top text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        onClick={() => setSelected(m)}
                        className="p-1.5 rounded-xl text-soc-muted hover:text-soc-primary hover:bg-soc-surface mr-1"
                        title="View details"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(m.id)}
                        className="p-1.5 rounded-xl text-soc-muted hover:text-soc-danger hover:bg-[#FDECEF]"
                        title="Delete mention"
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

        <Pagination
          page={data.page || 1}
          totalPages={data.total_pages || 1}
          total={data.total || 0}
          pageSize={12}
          onPageChange={setPage}
        />
      </div>

      {/* Mention Detail Modal */}
      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title="Mention Intelligence"
        subtitle={selected ? `${selected.platform} · ${formatDateTime(selected.posted_at)}` : ''}
      >
        {selected && (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <div className="text-base font-semibold text-soc-text">{selected.display_name || selected.username}</div>
                <div className="text-xs text-soc-muted">{selected.username}</div>
              </div>
              <SentimentBadge
                sentiment={selected.sentiment_analysis?.sentiment}
                confidence={selected.sentiment_analysis?.confidence}
              />
            </div>

            <div className="p-4 rounded-2xl bg-soc-sidebar border border-soc-border text-sm text-soc-text leading-relaxed">
              {selected.text}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: 'Likes', value: formatNumber(selected.likes) },
                { label: 'Shares', value: formatNumber(selected.shares) },
                { label: 'Comments', value: formatNumber(selected.comments) },
                { label: 'Reach', value: formatNumber(selected.reach) },
              ].map((stat) => (
                <div key={stat.label} className="p-3 rounded-2xl bg-white border border-soc-border/70 text-center">
                  <div className="text-lg font-semibold text-soc-text">{stat.value}</div>
                  <div className="text-[11px] text-soc-muted">{stat.label}</div>
                </div>
              ))}
            </div>

            {selected.sentiment_analysis && (
              <div className="p-4 rounded-2xl bg-white border border-soc-border space-y-2.5 text-xs">
                <div className="flex items-center gap-2 font-semibold text-soc-text">
                  <Sparkles className="w-4 h-4 text-soc-primary" />
                  TextBlob Sentiment Breakdown
                </div>
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <span className="text-soc-muted">Polarity:</span>{' '}
                    <strong className="text-soc-text">{selected.sentiment_analysis.polarity.toFixed(4)}</strong>
                  </div>
                  <div>
                    <span className="text-soc-muted">Subjectivity:</span>{' '}
                    <strong className="text-soc-text">{selected.sentiment_analysis.subjectivity.toFixed(4)}</strong>
                  </div>
                  <div>
                    <span className="text-soc-muted">Confidence:</span>{' '}
                    <strong className="text-soc-text">{Math.round(selected.sentiment_analysis.confidence * 100)}%</strong>
                  </div>
                  <div>
                    <span className="text-soc-muted">Topic:</span>{' '}
                    <strong className="text-soc-text">{selected.topic}</strong>
                  </div>
                </div>
                <div className="pt-1">
                  <span className="text-soc-muted block mb-1">Cleaned Text:</span>
                  <div className="p-2.5 rounded-xl bg-soc-surface text-soc-text/80 font-mono text-[11px]">
                    {selected.sentiment_analysis.cleaned_text}
                  </div>
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button onClick={() => handleDelete(selected.id)} className="soc-btn-secondary text-soc-danger border-soc-danger/30 hover:bg-[#FDECEF]">
                <Trash2 className="w-4 h-4" />
                Delete
              </button>
              <button onClick={() => setSelected(null)} className="soc-btn-primary">
                Done
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Add Mention Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add Brand Mention"
        subtitle="Automatically analyzed by Python TextBlob and stored in your database"
      >
        <form onSubmit={handleAddMention} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <label className="text-xs font-medium text-soc-text">
              Username / Handle
              <input
                required
                value={newMention.username}
                onChange={(e) => setNewMention({ ...newMention, username: e.target.value })}
                placeholder="@customer_handle"
                className="soc-input mt-1"
              />
            </label>
            <label className="text-xs font-medium text-soc-text">
              Platform
              <select
                value={newMention.platform}
                onChange={(e) => setNewMention({ ...newMention, platform: e.target.value })}
                className="soc-input mt-1"
              >
                {PLATFORMS.filter((p) => p !== 'All').map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </label>
          </div>

          <label className="block text-xs font-medium text-soc-text">
            Mention Text
            <textarea
              required
              rows={4}
              value={newMention.text}
              onChange={(e) => setNewMention({ ...newMention, text: e.target.value })}
              placeholder="Paste the social media post, comment, or customer review..."
              className="soc-input mt-1"
            />
          </label>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {['likes', 'shares', 'comments', 'reach'].map((field) => (
              <label key={field} className="text-xs font-medium text-soc-text capitalize">
                {field}
                <input
                  type="number"
                  min={0}
                  value={newMention[field]}
                  onChange={(e) => setNewMention({ ...newMention, [field]: e.target.value })}
                  className="soc-input mt-1"
                />
              </label>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAddOpen(false)} className="soc-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="soc-btn-primary">
              {saving ? 'Analyzing...' : 'Save & Analyze'}
            </button>
          </div>
        </form>
      </Modal>

      {/* CSV Import Modal */}
      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Import Mentions via CSV"
        subtitle="Upload exported social listening or review CSV files for bulk TextBlob analysis"
      >
        <div className="space-y-4">
          <div className="p-5 rounded-2xl border-2 border-dashed border-soc-secondary/60 bg-soc-sidebar/70 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-white border border-soc-border flex items-center justify-center text-soc-primary mx-auto">
              <FileSpreadsheet className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-medium text-soc-text">Select a .csv file (max 5 MB)</p>
              <p className="text-xs text-soc-muted mt-1">
                Required column: <code>text</code>. Optional: <code>username</code>, <code>platform</code>,{' '}
                <code>posted_at</code>, <code>likes</code>, <code>shares</code>, <code>comments</code>, <code>reach</code>.
              </p>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv"
              onChange={handleCsvUpload}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="soc-btn-primary"
            >
              <Upload className="w-4 h-4" />
              {uploading ? 'Processing CSV...' : 'Choose CSV File'}
            </button>
          </div>

          <div className="flex items-center justify-between text-xs text-soc-muted">
            <span>Need a starting format?</span>
            <button onClick={downloadTemplate} className="font-semibold text-soc-primary hover:underline">
              Download Sample Template
            </button>
          </div>
        </div>
      </Modal>
    </DashboardLayout>
  )
}
