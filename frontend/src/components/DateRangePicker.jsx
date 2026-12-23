import React, { useState } from 'react'
import { Calendar } from 'lucide-react'
import { useApp } from '../context/AppContext'

export function DateRangePicker() {
  const { dateRange, setDateRange } = useApp()
  const [showCustom, setShowCustom] = useState(dateRange.mode === 'custom')

  const presets = [
    { key: '7', label: '7d' },
    { key: '14', label: '14d' },
    { key: '30', label: '30d' },
  ]

  const selectPreset = (key) => {
    setShowCustom(false)
    setDateRange({ mode: key, days: Number(key), from: '', to: '' })
  }

  const applyCustom = () => {
    if (dateRange.from && dateRange.to) {
      setDateRange((prev) => ({ ...prev, mode: 'custom' }))
    }
  }

  return (
    <div className="relative">
      <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-soc-card border border-soc-border shadow-sm">
        {presets.map((p) => {
          const active = dateRange.mode === p.key && !showCustom
          return (
            <button
              key={p.key}
              onClick={() => selectPreset(p.key)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all ${
                active
                  ? 'bg-soc-primary text-white shadow-sm'
                  : 'text-soc-muted hover:text-soc-text hover:bg-soc-surface'
              }`}
            >
              {p.label}
            </button>
          )
        })}
        <button
          onClick={() => setShowCustom((v) => !v)}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-all ${
            dateRange.mode === 'custom' || showCustom
              ? 'bg-soc-primary text-white shadow-sm'
              : 'text-soc-muted hover:text-soc-text hover:bg-soc-surface'
          }`}
        >
          <Calendar className="w-3.5 h-3.5" />
          Custom
        </button>
      </div>

      {showCustom && (
        <div className="absolute right-0 mt-2 z-30 w-72 soc-card p-4 shadow-shell space-y-3 animate-fade-in">
          <div className="text-xs font-semibold text-soc-text">Custom Date Range</div>
          <div className="grid grid-cols-1 gap-2.5">
            <label className="text-[11px] text-soc-muted">
              From
              <input
                type="date"
                value={dateRange.from}
                onChange={(e) => setDateRange((prev) => ({ ...prev, from: e.target.value }))}
                className="soc-input mt-1 py-1.5 text-xs"
              />
            </label>
            <label className="text-[11px] text-soc-muted">
              To
              <input
                type="date"
                value={dateRange.to}
                onChange={(e) => setDateRange((prev) => ({ ...prev, to: e.target.value }))}
                className="soc-input mt-1 py-1.5 text-xs"
              />
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              onClick={() => selectPreset('30')}
              className="soc-btn-secondary py-1.5 px-3 text-xs"
            >
              Reset
            </button>
            <button
              onClick={() => {
                applyCustom()
                setShowCustom(false)
              }}
              className="soc-btn-primary py-1.5 px-3 text-xs"
            >
              Apply
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
