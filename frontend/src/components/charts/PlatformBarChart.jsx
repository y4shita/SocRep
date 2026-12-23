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

const BAR_COLORS = ['#D94F87', '#8F5B9E', '#E58FAF', '#A94722', '#D75B70']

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

export function PlatformBarChart({ data = [], height = 250 }) {
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#EEDAE4" vertical={false} />
          <XAxis dataKey="platform" tick={{ fontSize: 11.5, fill: '#392B35' }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fontSize: 11, fill: '#8C7584' }} axisLine={false} tickLine={false} allowDecimals={false} />
          <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(217,79,135,0.06)' }} />
          <Bar dataKey="mentions" name="Mentions" radius={[10, 10, 4, 4]} maxBarSize={48}>
            {data.map((_, i) => (
              <Cell key={i} fill={BAR_COLORS[i % BAR_COLORS.length]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export function EngagementBarChart({ data = [], height = 250 }) {
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 10, right: 12, left: -10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#EEDAE4" vertical={false} />
          <XAxis dataKey="platform" tick={{ fontSize: 11.5, fill: '#392B35' }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fontSize: 11, fill: '#8C7584' }} axisLine={false} tickLine={false} />
          <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(143,91,158,0.06)' }} />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 12, paddingTop: 6 }} />
          <Bar dataKey="likes" name="Likes" stackId="a" fill="#D94F87" radius={[0, 0, 0, 0]} maxBarSize={44} />
          <Bar dataKey="shares" name="Shares" stackId="a" fill="#8F5B9E" maxBarSize={44} />
          <Bar dataKey="comments" name="Comments" stackId="a" fill="#E58FAF" radius={[10, 10, 0, 0]} maxBarSize={44} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export function PlatformSentimentChart({ data = [], height = 260 }) {
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#EEDAE4" vertical={false} />
          <XAxis dataKey="platform" tick={{ fontSize: 11.5, fill: '#392B35' }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fontSize: 11, fill: '#8C7584' }} axisLine={false} tickLine={false} allowDecimals={false} />
          <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(217,79,135,0.05)' }} />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 12, paddingTop: 6 }} />
          <Bar dataKey="positive" name="Positive" fill="#65B89C" radius={[6, 6, 0, 0]} maxBarSize={26} />
          <Bar dataKey="neutral" name="Neutral" fill="#E7B66F" radius={[6, 6, 0, 0]} maxBarSize={26} />
          <Bar dataKey="negative" name="Negative" fill="#D75B70" radius={[6, 6, 0, 0]} maxBarSize={26} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
