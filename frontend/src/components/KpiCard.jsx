import React from 'react'
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'

export function KpiCard({
  title,
  value,
  subtitle,
  change,
  changeSuffix = '%',
  invertTrend = false,
  icon: Icon,
  accent = 'primary',
}) {
  const numChange = Number(change || 0)
  const isUp = numChange > 0
  const isZero = Math.abs(numChange) < 0.01
  const isGood = invertTrend ? !isUp : isUp

  const iconStyles = {
    primary: 'bg-[#FCE7F0] text-soc-primary',
    success: 'bg-[#E6F6F0] text-[#2D7A61]',
    danger: 'bg-[#FDECEF] text-soc-danger',
    plum: 'bg-[#F1E8F5] text-soc-plum',
    terracotta: 'bg-[#FCECE6] text-soc-terracotta',
    warning: 'bg-[#FDF4E4] text-[#9A6B21]',
  }[accent] || 'bg-[#FCE7F0] text-soc-primary'

  const trendClass = isZero
    ? 'bg-soc-surface text-soc-muted'
    : isGood
    ? 'bg-[#E6F6F0] text-[#2D7A61]'
    : 'bg-[#FDECEF] text-[#A2364A]'

  const TrendIcon = isZero ? Minus : isUp ? ArrowUpRight : ArrowDownRight

  return (
    <div className="soc-card soc-card-hover p-5 flex flex-col justify-between gap-3">
      <div className="flex items-start justify-between gap-3">
        <span className="text-xs font-medium tracking-wide text-soc-muted uppercase">{title}</span>
        {Icon && (
          <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${iconStyles}`}>
            <Icon className="w-[18px] h-[18px]" />
          </div>
        )}
      </div>

      <div className="flex items-baseline justify-between gap-3 flex-wrap">
        <span className="font-serif text-3xl font-semibold text-soc-text tracking-tight">{value}</span>
        <span className={`inline-flex items-center gap-0.5 px-2.5 py-1 rounded-full text-xs font-semibold ${trendClass}`}>
          <TrendIcon className="w-3.5 h-3.5" />
          {numChange > 0 ? '+' : ''}
          {numChange}
          {changeSuffix}
        </span>
      </div>

      <div className="text-xs text-soc-muted">{subtitle}</div>
    </div>
  )
}
