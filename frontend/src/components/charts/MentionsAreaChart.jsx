import React from 'react'
import {
  Area,
  AreaChart,
  CartesianGrid,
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
          <strong className="text-soc-text">{Number(entry.value).toLocaleString()}</strong>
        </div>
      ))}
    </div>
  )
}

export function MentionsAreaChart({ data = [], height = 260 }) {
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer>
        <AreaChart data={data} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
          <defs>
            <linearGradient id="socMentionsPink" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#D94F87" stopOpacity={0.34} />
              <stop offset="95%" stopColor="#D94F87" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#EEDAE4" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 11, fill: '#8C7584' }}
            axisLine={false}
            tickLine={false}
            minTickGap={18}
          />
          <YAxis
            tick={{ fontSize: 11, fill: '#8C7584' }}
            axisLine={false}
            tickLine={false}
            allowDecimals={false}
          />
          <Tooltip content={<CustomTooltip />} />
          <Area
            type="monotone"
            dataKey="mentions"
            name="Mentions"
            stroke="#D94F87"
            strokeWidth={2.5}
            fill="url(#socMentionsPink)"
            activeDot={{ r: 5, fill: '#D94F87', stroke: '#FFF8FB', strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
