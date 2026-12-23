import React, { useState } from 'react'
import { Sidebar } from '../components/Sidebar'
import { Header } from '../components/Header'

export function DashboardLayout({ title, subtitle, showDatePicker = true, children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false)

  return (
    <div className="socrep-backdrop min-h-screen p-0 sm:p-3 lg:p-5">
      <div className="max-w-[1540px] mx-auto min-h-screen sm:min-h-[calc(100vh-1.5rem)] lg:min-h-[calc(100vh-2.5rem)] bg-soc-surface sm:rounded-[28px] border border-white/60 shadow-shell flex overflow-hidden">
        <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
        <div className="flex-1 flex flex-col min-w-0">
          <Header
            onMenuClick={() => setSidebarOpen(true)}
            pageTitle={title}
            pageSubtitle={subtitle}
            showDatePicker={showDatePicker}
          />
          <main className="flex-1 px-4 sm:px-7 py-6 space-y-6 overflow-x-hidden">
            {children}
          </main>
        </div>
      </div>
    </div>
  )
}
