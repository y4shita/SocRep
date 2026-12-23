import React from 'react'

export function KpiSkeletonGrid({ count = 6 }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="soc-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="skeleton h-3.5 w-24" />
            <div className="skeleton h-9 w-9 rounded-2xl" />
          </div>
          <div className="skeleton h-8 w-28" />
          <div className="skeleton h-3 w-36" />
        </div>
      ))}
    </div>
  )
}

export function ChartSkeleton({ height = 'h-64' }) {
  return (
    <div className="soc-card p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div className="skeleton h-4 w-40" />
        <div className="skeleton h-3.5 w-20" />
      </div>
      <div className={`skeleton w-full ${height}`} />
    </div>
  )
}

export function TableSkeleton({ rows = 6 }) {
  return (
    <div className="space-y-2.5 p-4">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="skeleton h-12 w-full rounded-xl" />
      ))}
    </div>
  )
}
