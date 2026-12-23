import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, CheckCircle2, Lock, Mail, ShieldCheck, Sparkles, User, Building2 } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { getErrorMessage } from '../services/api'

export function AuthPage() {
  const [mode, setMode] = useState('login')
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: '',
    company: '',
    seed_demo_data: true,
  })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const { login, register } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      if (mode === 'login') {
        await login(form.email, form.password)
        toast.success('Welcome back to SocRep!')
      } else {
        await register({
          full_name: form.full_name,
          email: form.email,
          password: form.password,
          company: form.company || 'My Brand Studio',
          seed_demo_data: form.seed_demo_data,
        })
        toast.success('Account created! Your workspace is ready.')
      }
      navigate('/', { replace: true })
    } catch (err) {
      setError(getErrorMessage(err, 'Authentication failed.'))
    } finally {
      setSubmitting(false)
    }
  }

  const loginWithDemo = async () => {
    setError('')
    setSubmitting(true)
    try {
      await login('demo@socrep.app', 'socrep123')
      toast.success('Signed in to the SocRep demo workspace!')
      navigate('/', { replace: true })
    } catch (err) {
      setError(getErrorMessage(err, 'Demo sign-in failed. Make sure the backend server is running.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="socrep-backdrop min-h-screen flex items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-5xl bg-soc-surface rounded-[30px] shadow-shell border border-white/70 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Editorial Left Panel */}
        <div className="lg:col-span-6 p-8 sm:p-11 bg-gradient-to-br from-[#FBEFF4] via-[#F7DCE9] to-[#EFC3D7] flex flex-col justify-between gap-8 relative overflow-hidden">
          <div className="absolute -top-16 -right-16 w-56 h-56 rounded-full bg-white/30 blur-2xl pointer-events-none" />
          <div className="absolute -bottom-16 -left-16 w-56 h-56 rounded-full bg-soc-primary/15 blur-2xl pointer-events-none" />

          <div className="relative z-10">
            <div className="flex items-center gap-3 mb-10">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#D94F87] to-[#8F5B9E] flex items-center justify-center shadow-glow">
                <Sparkles className="w-5 h-5 text-white" />
              </div>
              <div>
                <div className="font-serif text-2xl font-bold text-soc-text leading-none">SocRep</div>
                <div className="text-[11px] uppercase tracking-widest text-soc-muted mt-1">
                  Social Reputation Intelligence
                </div>
              </div>
            </div>

            <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-soc-text leading-tight">
              Turn every social mention into <span className="italic text-soc-primary">calm, actionable</span> insight.
            </h1>
            <p className="text-sm text-soc-text/75 mt-4 leading-relaxed max-w-md">
              Monitor brand sentiment in real time, spot emerging crises before they escalate,
              benchmark competitors, and export executive-ready PDF & CSV reputation reports.
            </p>
          </div>

          <div className="relative z-10 space-y-3">
            {[
              'Python TextBlob sentiment scoring with full explainability',
              '560+ realistic demo mentions pre-loaded with CSV import pipeline',
              'Automated crisis alerts, competitor benchmarks & PDF reporting',
              'Honest official API connectors — zero scraping, zero fake syncs',
            ].map((item) => (
              <div key={item} className="flex items-start gap-2.5 text-xs text-soc-text/85">
                <CheckCircle2 className="w-4 h-4 text-soc-primary shrink-0 mt-0.5" />
                <span>{item}</span>
              </div>
            ))}

            <div className="mt-5 p-4 rounded-2xl bg-white/65 border border-white/80 backdrop-blur-sm">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-soc-muted">
                    Instant Portfolio Demo
                  </div>
                  <div className="text-xs text-soc-text mt-1">
                    Email: <code className="font-semibold">demo@socrep.app</code> · Pass:{' '}
                    <code className="font-semibold">socrep123</code>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={loginWithDemo}
                  disabled={submitting}
                  className="soc-btn-primary py-2 px-3.5 text-xs"
                >
                  Try Demo
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Form Panel */}
        <div className="lg:col-span-6 p-8 sm:p-11 bg-soc-card flex flex-col justify-center">
          <div className="inline-flex p-1 rounded-2xl bg-soc-surface border border-soc-border mb-7 self-start">
            <button
              type="button"
              onClick={() => {
                setMode('login')
                setError('')
              }}
              className={`px-5 py-2 rounded-xl text-xs font-semibold transition-all ${
                mode === 'login' ? 'bg-soc-card text-soc-text shadow-sm' : 'text-soc-muted hover:text-soc-text'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register')
                setError('')
              }}
              className={`px-5 py-2 rounded-xl text-xs font-semibold transition-all ${
                mode === 'register' ? 'bg-soc-card text-soc-text shadow-sm' : 'text-soc-muted hover:text-soc-text'
              }`}
            >
              Create Account
            </button>
          </div>

          <h2 className="font-serif text-2xl font-semibold text-soc-text">
            {mode === 'login' ? 'Welcome back' : 'Create your SocRep workspace'}
          </h2>
          <p className="text-xs text-soc-muted mt-1 mb-6">
            {mode === 'login'
              ? 'Sign in to access your brand mentions, sentiment analytics, and reports.'
              : 'Get started in seconds with optional pre-seeded demo analytics.'}
          </p>

          {error && (
            <div className="mb-4 px-4 py-3 rounded-2xl bg-[#FDECEF] border border-soc-danger/35 text-xs text-[#9E243B]">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <>
                <label className="block">
                  <span className="text-xs font-medium text-soc-text">Full Name</span>
                  <div className="relative mt-1.5">
                    <User className="w-4 h-4 text-soc-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={form.full_name}
                      onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                      placeholder="Aarav Mehta"
                      className="soc-input pl-10"
                    />
                  </div>
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-soc-text">Company / Brand Studio</span>
                  <div className="relative mt-1.5">
                    <Building2 className="w-4 h-4 text-soc-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={form.company}
                      onChange={(e) => setForm({ ...form, company: e.target.value })}
                      placeholder="Velora Studio"
                      className="soc-input pl-10"
                    />
                  </div>
                </label>
              </>
            )}

            <label className="block">
              <span className="text-xs font-medium text-soc-text">Work Email</span>
              <div className="relative mt-1.5">
                <Mail className="w-4 h-4 text-soc-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="you@company.com"
                  className="soc-input pl-10"
                />
              </div>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-soc-text">Password</span>
              <div className="relative mt-1.5">
                <Lock className="w-4 h-4 text-soc-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  minLength={mode === 'register' ? 6 : 1}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="••••••••"
                  className="soc-input pl-10"
                />
              </div>
            </label>

            {mode === 'register' && (
              <label className="flex items-start gap-2.5 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.seed_demo_data}
                  onChange={(e) => setForm({ ...form, seed_demo_data: e.target.checked })}
                  className="mt-0.5 accent-soc-primary w-4 h-4 rounded"
                />
                <span className="text-xs text-soc-muted leading-snug">
                  Pre-populate my workspace with 560+ realistic demo mentions & competitor benchmarks (labeled Demo Mode).
                </span>
              </label>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="soc-btn-primary w-full py-3 mt-2"
            >
              {submitting
                ? mode === 'login'
                  ? 'Signing in...'
                  : 'Creating workspace...'
                : mode === 'login'
                ? 'Sign In to SocRep'
                : 'Create Workspace'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="mt-6 flex items-center gap-2 text-[11px] text-soc-muted justify-center">
            <ShieldCheck className="w-3.5 h-3.5 text-soc-success" />
            <span>Passwords secured with bcrypt hashing & signed JWT sessions.</span>
          </div>
        </div>
      </div>
    </div>
  )
}
