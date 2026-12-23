import React from 'react'
import { Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'

export function DemoBanner({ mode = 'demo', compact = false }) {
  if (mode === 'live') return null
  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-soc-warning/40 bg-[#FFF8EB] text-[#7D571D] ${
        compact ? 'px-3 py-1.5 text-xs' : 'px-4 py-2.5 text-xs'
      }`}
    >
      <div className="flex items-center gap-2">
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E7B66F]/25 font-semibold text-[#7A5114]">
          <Sparkles className="w-3 h-3" />
          {mode === 'mixed' ? 'Mixed Data' : 'Demo Mode'}
        </span>
        <span>
          {mode === 'mixed'
            ? 'Showing a blend of user-imported CSV/manual posts and labeled sample demo data.'
            : 'Displaying realistic sample mentions analyzed with TextBlob. No social APIs are falsely connected.'}
        </span>
      </div>
      <Link
        to="/settings"
        className="font-semibold text-soc-terracotta hover:underline whitespace-nowrap"
      >
        Configure APIs →
      </Link>
    </div>
  )
}
