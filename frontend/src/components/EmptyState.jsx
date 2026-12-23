import React from 'react'
import { Inbox } from 'lucide-react'

export function EmptyState({ icon: Icon = Inbox, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6">
      <div className="w-12 h-12 rounded-2xl bg-soc-surface border border-soc-border flex items-center justify-center text-soc-primary mb-3">
        <Icon className="w-6 h-6" />
      </div>
      <h4 className="font-medium text-soc-text text-sm">{title}</h4>
      {description && <p className="text-xs text-soc-muted mt-1 max-w-sm leading-relaxed">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
