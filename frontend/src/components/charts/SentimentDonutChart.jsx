import React from 'react'
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'

const CustomTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null
  const d = payload[0].payload
  return (
    <div className="bg-white/95 border border-soc-border rounded-2xl shadow-soft px-3.5 py-2.5 text-xs">
      <div className="font-semibold text-soc-text flex items-center gap-1.5">
        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: d.color }} />
        {d.name}
      </div>
      <div className="text-soc-muted mt-0.5">
        {d.value.toLocaleString()} mentions ({d.percentage}%)
      </div>
    </div>
  )
}

export function SentimentDonutChart({ data = [] }) {
  const total = data.reduce((sum, item) => sum + (item.value || 0), 0)
  const safeData = total > 0 ? data : [{ name: 'No Data', value: 1, percentage: 0, color: '#EBD7E2' }]

  return (
    <div className="flex flex-col sm:flex-row items-center gap-4">
      <div className="relative w-full sm:w-52 h-52 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={safeData}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={62}
              outerRadius={88}
              paddingAngle={total > 0 ? 3 : 0}
              stroke="none"
            >
              {safeData.map((entry, idx) => (
                <Cell key={idx} fill={entry.color} />
              ))}
            </Pie>
            {total > 0 && <Tooltip content={<CustomTooltip />} />}
          </PieChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="font-serif text-2xl font-semibold text-soc-text">{total.toLocaleString()}</span>
          <span className="text-[11px] text-soc-muted uppercase tracking-wider">Mentions</span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-2.5">
        {data.map((item) => (
          <div
            key={item.name}
            className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl bg-soc-sidebar/70 border border-soc-border/50"
          >
            <div className="flex items-center gap-2.5">
              <span className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }} />
              <span className="text-sm font-medium text-soc-text">{item.name}</span>
            </div>
            <div className="text-right">
              <div className="text-sm font-semibold text-soc-text">{item.percentage}%</div>
              <div className="text-[11px] text-soc-muted">{item.value.toLocaleString()} posts</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
