import React from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-white/95 border border-soc-border rounded-2xl shadow-soft px-3.5 py-2.5 text-xs">
      <div className="font-semibold text-soc-text mb-1">{label}</div>
      {payload.map((entry) => (
        <div key={entry.dataKey} className="flex items-center justify-between gap-4 text-soc-muted">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color }} />
            {entry.name}
          </span>
          <strong className="text-soc-text">
            {entry.value}
            {entry.dataKey.includes('pct') || entry.dataKey === 'share_of_voice' ? '%' : ''}
          </strong>
        </div>
      ))}
    </div>
  )
}

export function CompetitorSentimentChart({ data = [], height = 270 }) {
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#EEDAE4" vertical={false} />
          <XAxis
            dataKey="name"
            tick={{ fontSize: 11, fill: '#392B35' }}
            axisLine={false}
            tickLine={false}
            interval={0}
            tickFormatter={(v) => (v.length > 14 ? `${v.slice(0, 12)}…` : v)}
          />
          <YAxis tick={{ fontSize: 11, fill: '#8C7584' }} axisLine={false} tickLine={false} unit="%" />
          <Tooltip content={<CustomTooltip />} />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 12, paddingTop: 6 }} />
          <Bar dataKey="positive_pct" name="Positive %" fill="#65B89C" radius={[8, 8, 0, 0]} maxBarSize={32} />
          <Bar dataKey="negative_pct" name="Negative %" fill="#D75B70" radius={[8, 8, 0, 0]} maxBarSize={32} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export function CompetitorSovChart({ data = [], height = 270 }) {
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer>
        <BarChart data={data} layout="vertical" margin={{ top: 6, right: 20, left: 20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#EEDAE4" horizontal={false} />
          <XAxis type="number" tick={{ fontSize: 11, fill: '#8C7584' }} axisLine={false} tickLine={false} unit="%" />
          <YAxis
            type="category"
            dataKey="name"
            width={112}
            tick={{ fontSize: 11.5, fill: '#392B35' }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip content={<CustomTooltip />} />
          <Bar dataKey="share_of_voice" name="Share of Voice" radius={[0, 10, 10, 0]} maxBarSize={28}>
            {data.map((row, idx) => (
              <Cell key={idx} fill={row.is_own_brand ? '#D94F87' : idx % 2 === 0 ? '#8F5B9E' : '#E58FAF'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
