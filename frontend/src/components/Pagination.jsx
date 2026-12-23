import React from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

export function Pagination({ page, totalPages, total, pageSize, onPageChange }) {
  if (total <= 0) return null
  const start = (page - 1) * pageSize + 1
  const end = Math.min(total, page * pageSize)

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-5 py-3.5 border-t border-soc-border/70 text-xs text-soc-muted">
      <span>
        Showing <strong className="text-soc-text">{start}</strong>–<strong className="text-soc-text">{end}</strong> of{' '}
        <strong className="text-soc-text">{total}</strong> results
      </span>
      <div className="flex items-center gap-1.5">
        <button
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-soc-border bg-white text-soc-text hover:bg-soc-sidebar disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          Prev
        </button>
        <span className="px-3 py-1.5 font-medium text-soc-text">
          Page {page} / {totalPages}
        </span>
        <button
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-soc-border bg-white text-soc-text hover:bg-soc-sidebar disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          Next
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  )
}
