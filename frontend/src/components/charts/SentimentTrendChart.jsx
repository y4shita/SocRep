import React from 'react'
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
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
          <strong className="text-soc-text">{entry.value}</strong>
        </div>
      ))}
    </div>
  )
}

export function SentimentTrendChart({ data = [], height = 260, onlyNegative = false }) {
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 10, right: 14, left: -16, bottom: 0 }}>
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
          <Legend iconType="circle" wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
          {!onlyNegative && (
            <Line
              type="monotone"
              dataKey="positive"
              name="Positive"
              stroke="#65B89C"
              strokeWidth={2.5}
              dot={false}
              activeDot={{ r: 4 }}
            />
          )}
          {!onlyNegative && (
            <Line
              type="monotone"
              dataKey="neutral"
              name="Neutral"
              stroke="#E7B66F"
              strokeWidth={2.2}
              dot={false}
              activeDot={{ r: 4 }}
            />
          )}
          <Line
            type="monotone"
            dataKey="negative"
            name="Negative"
            stroke="#D75B70"
            strokeWidth={2.5}
            dot={false}
            activeDot={{ r: 4 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
