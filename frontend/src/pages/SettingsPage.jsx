import React, { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Bell,
  ExternalLink,
  Link2,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldAlert,
  User,
} from 'lucide-react'
import { DashboardLayout } from '../layouts/DashboardLayout'
import { Modal } from '../components/Modal'
import { useApp } from '../context/AppContext'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { getErrorMessage, settingsApi } from '../services/api'

export function SettingsPage() {
  const { activeBrandId, loadBrands, triggerRefresh } = useApp()
  const { updateLocalUser } = useAuth()
  const toast = useToast()
  const [searchParams] = useSearchParams()
  const [tab, setTab] = useState(searchParams.get('tab') || 'profile')
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [resetting, setResetting] = useState(false)
  const [syncingPlatform, setSyncingPlatform] = useState('')
  const [brandModalOpen, setBrandModalOpen] = useState(false)

  const [form, setForm] = useState({
    full_name: '',
    role: '',
    company: '',
    brand_name: '',
    brand_handle: '',
    industry: '',
    negative_count_threshold: 15,
    negative_ratio_threshold: 30,
    volume_spike_multiplier: 1.75,
    keyword_alert_threshold: 8,
    watched_keywords_text: '',
    email_alerts_enabled: true,
    digest_frequency: 'daily',
  })

  const [newBrand, setNewBrand] = useState({ name: '', handle: '', industry: 'Consumer Brand', description: '' })

  const loadSettings = useCallback(async () => {
    if (!activeBrandId) return
    setLoading(true)
    try {
      const res = await settingsApi.get({ brand_id: activeBrandId })
      setData(res)
      setForm({
        full_name: res.user.full_name || '',
        role: res.user.role || '',
        company: res.user.company || '',
        brand_name: res.brand.name || '',
        brand_handle: res.brand.handle || '',
        industry: res.brand.industry || '',
        negative_count_threshold: res.brand.negative_count_threshold,
        negative_ratio_threshold: res.brand.negative_ratio_threshold,
        volume_spike_multiplier: res.brand.volume_spike_multiplier,
        keyword_alert_threshold: res.brand.keyword_alert_threshold,
        watched_keywords_text: (res.brand.watched_keywords || []).join(', '),
        email_alerts_enabled: res.brand.email_alerts_enabled,
        digest_frequency: res.brand.digest_frequency,
      })
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load settings.'))
    } finally {
      setLoading(false)
    }
  }, [activeBrandId])

  useEffect(() => {
    loadSettings()
  }, [loadSettings])

  const handleSave = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      const res = await settingsApi.update({
        brand_id: activeBrandId,
        full_name: form.full_name,
        role: form.role,
        company: form.company,
        brand_name: form.brand_name,
        brand_handle: form.brand_handle,
        industry: form.industry,
        negative_count_threshold: Number(form.negative_count_threshold),
        negative_ratio_threshold: Number(form.negative_ratio_threshold),
        volume_spike_multiplier: Number(form.volume_spike_multiplier),
        keyword_alert_threshold: Number(form.keyword_alert_threshold),
        watched_keywords: form.watched_keywords_text
          .split(',')
          .map((k) => k.trim())
          .filter(Boolean),
        email_alerts_enabled: form.email_alerts_enabled,
        digest_frequency: form.digest_frequency,
      })
      updateLocalUser(res.user)
      await loadBrands()
      toast.success('Settings saved successfully!')
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to save settings.'))
    } finally {
      setSaving(false)
    }
  }

  const handleCreateBrand = async (e) => {
    e.preventDefault()
    try {
      await settingsApi.createBrand(newBrand)
      toast.success(`Created brand "${newBrand.name}".`)
      setBrandModalOpen(false)
      setNewBrand({ name: '', handle: '', industry: 'Consumer Brand', description: '' })
      await loadBrands()
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not create brand.'))
    }
  }

  const handleSync = async (platform) => {
    setSyncingPlatform(platform)
    try {
      const res = await settingsApi.syncIntegration(platform, activeBrandId)
      if (res.ok) {
        toast.success(res.message)
        triggerRefresh()
        loadSettings()
      } else {
        toast.warning(res.message)
      }
    } catch (err) {
      toast.error(getErrorMessage(err, `Sync check failed for ${platform}.`))
    } finally {
      setSyncingPlatform('')
    }
  }

  const handleResetDemo = async () => {
    if (!window.confirm('Reset all demo brands and regenerate 560+ fresh sample mentions?')) return
    setResetting(true)
    try {
      const res = await settingsApi.resetDemo()
      toast.success(res.message)
      await loadBrands()
      triggerRefresh()
      loadSettings()
    } catch (err) {
      toast.error(getErrorMessage(err, 'Demo reset failed.'))
    } finally {
      setResetting(false)
    }
  }

  const tabs = [
    { id: 'profile', label: 'Profile & Brands', icon: User },
    { id: 'alerts', label: 'Alert Thresholds', icon: Bell },
    { id: 'integrations', label: 'Social Integrations', icon: Link2 },
  ]

  return (
    <DashboardLayout
      title="Settings & Integrations"
      subtitle="Manage your profile, brands, crisis alert thresholds, and official API connectors"
      showDatePicker={false}
    >
      {/* Tabs */}
      <div className="inline-flex p-1.5 rounded-2xl bg-soc-card border border-soc-border shadow-sm gap-1 flex-wrap">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
              tab === id
                ? 'bg-soc-primary text-white shadow-glow'
                : 'text-soc-muted hover:text-soc-text hover:bg-soc-surface'
            }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="soc-card p-10 text-center text-xs text-soc-muted">Loading settings...</div>
      ) : (
        <>
          {tab === 'profile' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <form onSubmit={handleSave} className="lg:col-span-7 soc-card p-6 space-y-4">
                <h2 className="font-serif text-lg font-semibold text-soc-text">Account & Active Brand</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <label className="text-xs font-medium text-soc-text">
                    Full Name
                    <input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="soc-input mt-1" />
                  </label>
                  <label className="text-xs font-medium text-soc-text">
                    Role
                    <input value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="soc-input mt-1" />
                  </label>
                  <label className="text-xs font-medium text-soc-text sm:col-span-2">
                    Company / Workspace
                    <input value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} className="soc-input mt-1" />
                  </label>
                </div>

                <div className="pt-3 border-t border-soc-border/70 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <label className="text-xs font-medium text-soc-text">
                    Brand Name
                    <input value={form.brand_name} onChange={(e) => setForm({ ...form, brand_name: e.target.value })} className="soc-input mt-1" />
                  </label>
                  <label className="text-xs font-medium text-soc-text">
                    Primary Handle
                    <input value={form.brand_handle} onChange={(e) => setForm({ ...form, brand_handle: e.target.value })} className="soc-input mt-1" />
                  </label>
                  <label className="text-xs font-medium text-soc-text">
                    Industry
                    <input value={form.industry} onChange={(e) => setForm({ ...form, industry: e.target.value })} className="soc-input mt-1" />
                  </label>
                </div>

                <div className="pt-2 flex justify-end">
                  <button type="submit" disabled={saving} className="soc-btn-primary">
                    <Save className="w-4 h-4" />
                    {saving ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </form>

              <div className="lg:col-span-5 space-y-5">
                <div className="soc-card p-6 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-serif text-lg font-semibold text-soc-text">Monitored Brands</h2>
                    <button onClick={() => setBrandModalOpen(true)} className="soc-btn-secondary py-1.5 px-3 text-xs">
                      <Plus className="w-3.5 h-3.5" />
                      Add Brand
                    </button>
                  </div>
                  <div className="space-y-2">
                    {(data?.brands || []).map((b) => (
                      <div key={b.id} className="flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-soc-sidebar/70 border border-soc-border/60 text-xs">
                        <div>
                          <div className="font-semibold text-soc-text">{b.name}</div>
                          <div className="text-[11px] text-soc-muted">{b.handle || b.industry}</div>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${b.is_demo ? 'bg-[#FDF4E4] text-[#8F6422]' : 'bg-[#E6F6F0] text-[#2D7A61]'}`}>
                          {b.is_demo ? 'Demo' : 'Custom'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="soc-card p-6 space-y-3 border-soc-warning/40">
                  <h2 className="font-serif text-lg font-semibold text-soc-text">Demo Data Controls</h2>
                  <p className="text-xs text-soc-muted leading-relaxed">
                    Restore the built-in sample dataset (560+ realistic mentions across 2 demo brands, competitors, and alerts) at any time.
                  </p>
                  <button onClick={handleResetDemo} disabled={resetting} className="soc-btn-secondary w-full text-xs">
                    <RotateCcw className="w-4 h-4" />
                    {resetting ? 'Resetting Demo Data...' : 'Reset Demo Data'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'alerts' && (
            <form onSubmit={handleSave} className="soc-card p-6 max-w-3xl space-y-5">
              <div>
                <h2 className="font-serif text-lg font-semibold text-soc-text">Automated Crisis Alert Thresholds</h2>
                <p className="text-xs text-soc-muted mt-0.5">
                  Configure when SocRep flags potential reputation issues during scheduled or manual scans.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="text-xs font-medium text-soc-text">
                  Max Negative Mentions (7-day window)
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={form.negative_count_threshold}
                    onChange={(e) => setForm({ ...form, negative_count_threshold: e.target.value })}
                    className="soc-input mt-1"
                  />
                </label>
                <label className="text-xs font-medium text-soc-text">
                  Negative Sentiment Ratio Alert (%)
                  <input
                    type="number"
                    min={1}
                    max={100}
                    step="0.5"
                    value={form.negative_ratio_threshold}
                    onChange={(e) => setForm({ ...form, negative_ratio_threshold: e.target.value })}
                    className="soc-input mt-1"
                  />
                </label>
                <label className="text-xs font-medium text-soc-text">
                  Volume Spike Multiplier (vs prior period)
                  <input
                    type="number"
                    min={1.1}
                    max={10}
                    step="0.1"
                    value={form.volume_spike_multiplier}
                    onChange={(e) => setForm({ ...form, volume_spike_multiplier: e.target.value })}
                    className="soc-input mt-1"
                  />
                </label>
                <label className="text-xs font-medium text-soc-text">
                  Watched Keyword Occurrence Threshold
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={form.keyword_alert_threshold}
                    onChange={(e) => setForm({ ...form, keyword_alert_threshold: e.target.value })}
                    className="soc-input mt-1"
                  />
                </label>
              </div>

              <label className="block text-xs font-medium text-soc-text">
                Watched Crisis Keywords (comma-separated)
                <input
                  value={form.watched_keywords_text}
                  onChange={(e) => setForm({ ...form, watched_keywords_text: e.target.value })}
                  placeholder="refund, delayed, broken, scam, outage"
                  className="soc-input mt-1"
                />
              </label>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-soc-border/70">
                <label className="flex items-center gap-2 text-xs text-soc-text cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.email_alerts_enabled}
                    onChange={(e) => setForm({ ...form, email_alerts_enabled: e.target.checked })}
                    className="accent-soc-primary w-4 h-4"
                  />
                  Enable digest notifications
                </label>
                <select
                  value={form.digest_frequency}
                  onChange={(e) => setForm({ ...form, digest_frequency: e.target.value })}
                  className="soc-input w-auto py-1.5 text-xs"
                >
                  <option value="realtime">Real-time</option>
                  <option value="daily">Daily Digest</option>
                  <option value="weekly">Weekly Digest</option>
                </select>
              </div>

              <div className="flex justify-end">
                <button type="submit" disabled={saving} className="soc-btn-primary">
                  <Save className="w-4 h-4" />
                  {saving ? 'Saving...' : 'Save Thresholds'}
                </button>
              </div>
            </form>
          )}

          {tab === 'integrations' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl border border-soc-secondary/40 bg-[#FDF0F6] flex items-start gap-3 text-xs text-soc-text">
                <ShieldAlert className="w-5 h-5 text-soc-primary shrink-0 mt-0.5" />
                <div>
                  <strong className="font-semibold">Honest Official API Architecture:</strong>{' '}
                  SocRep never scrapes social media platforms or fakes connected accounts. X uses <code>Tweepy</code> with
                  the official X API v2; Instagram, Facebook, YouTube, and Pinterest are modular OAuth interface connectors.
                  When API keys are not set in server <code>.env</code>, connectors clearly show <strong>Disconnected</strong> and
                  power analytics via CSV import or Demo Mode.
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(data?.integrations || []).map((integ) => (
                  <div key={integ.platform} className="soc-card p-5 space-y-3 flex flex-col justify-between">
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-serif text-lg font-semibold text-soc-text">{integ.platform}</h3>
                          <p className="text-[11px] text-soc-muted">{integ.official_api_name}</p>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-full border text-[11px] font-semibold ${
                            integ.connection_status === 'connected'
                              ? 'bg-[#E6F6F0] text-[#2D7A61] border-[#65B89C]/40'
                              : integ.api_configured
                              ? 'bg-[#FDF4E4] text-[#8F6422] border-[#E7B66F]/45'
                              : 'bg-soc-surface text-soc-muted border-soc-border'
                          }`}
                        >
                          {integ.connection_status === 'connected'
                            ? 'Connected (Live)'
                            : integ.api_configured
                            ? 'Ready to Connect'
                            : 'Disconnected · Demo Mode'}
                        </span>
                      </div>
                      <p className="text-xs text-soc-text/80 leading-relaxed">{integ.status_message}</p>
                      <div className="text-[11px] text-soc-muted space-y-1">
                        <div>Auth: <strong className="text-soc-text">{integ.auth_method}</strong></div>
                        <div>
                          Env vars:{' '}
                          {(integ.required_env_vars || []).map((v) => (
                            <code key={v} className="px-1.5 py-0.5 rounded bg-soc-surface text-[10px] mr-1">{v}</code>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-3 border-t border-soc-border/60">
                      <a
                        href={integ.docs_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-soc-primary hover:underline"
                      >
                        API Docs <ExternalLink className="w-3 h-3" />
                      </a>
                      <button
                        onClick={() => handleSync(integ.platform)}
                        disabled={syncingPlatform === integ.platform}
                        className="soc-btn-secondary py-1.5 px-3 text-xs"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${syncingPlatform === integ.platform ? 'animate-spin' : ''}`} />
                        Test Sync
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* New Brand Modal */}
      <Modal
        open={brandModalOpen}
        onClose={() => setBrandModalOpen(false)}
        title="Add New Brand"
        subtitle="Track an additional brand in your SocRep workspace"
      >
        <form onSubmit={handleCreateBrand} className="space-y-4">
          <label className="block text-xs font-medium text-soc-text">
            Brand Name
            <input
              required
              value={newBrand.name}
              onChange={(e) => setNewBrand({ ...newBrand, name: e.target.value })}
              placeholder="e.g. Solstice Coffee"
              className="soc-input mt-1"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs font-medium text-soc-text">
              Handle
              <input
                value={newBrand.handle}
                onChange={(e) => setNewBrand({ ...newBrand, handle: e.target.value })}
                placeholder="@solsticecoffee"
                className="soc-input mt-1"
              />
            </label>
            <label className="text-xs font-medium text-soc-text">
              Industry
              <input
                value={newBrand.industry}
                onChange={(e) => setNewBrand({ ...newBrand, industry: e.target.value })}
                className="soc-input mt-1"
              />
            </label>
          </div>
          <label className="block text-xs font-medium text-soc-text">
            Description
            <textarea
              rows={2}
              value={newBrand.description}
              onChange={(e) => setNewBrand({ ...newBrand, description: e.target.value })}
              className="soc-input mt-1"
            />
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setBrandModalOpen(false)} className="soc-btn-secondary">Cancel</button>
            <button type="submit" className="soc-btn-primary">Create Brand</button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  )
}
