import React from 'react'

export function SentimentBadge({ sentiment, confidence, showDot = true, size = 'sm' }) {
  const s = (sentiment || 'Neutral').toLowerCase()
  const config =
    s === 'positive'
      ? {
          bg: 'bg-[#E6F6F0]',
          text: 'text-[#2D7A61]',
          border: 'border-[#65B89C]/35',
          dot: 'bg-[#65B89C]',
          label: 'Positive',
        }
      : s === 'negative'
      ? {
          bg: 'bg-[#FDECEF]',
          text: 'text-[#A2364A]',
          border: 'border-[#D75B70]/35',
          dot: 'bg-[#D75B70]',
          label: 'Negative',
        }
      : {
          bg: 'bg-[#FDF4E4]',
          text: 'text-[#8F6422]',
          border: 'border-[#E7B66F]/40',
          dot: 'bg-[#E7B66F]',
          label: 'Neutral',
        }

  const pad = size === 'xs' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-medium whitespace-nowrap ${pad} ${config.bg} ${config.text} ${config.border}`}
    >
      {showDot && <span className={`w-1.5 h-1.5 rounded-full ${config.dot}`} />}
      <span>{config.label}</span>
      {typeof confidence === 'number' && (
        <span className="opacity-70 font-normal">{Math.round(confidence * 100)}%</span>
      )}
    </span>
  )
}
