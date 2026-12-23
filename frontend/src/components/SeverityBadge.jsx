import React from 'react'

export function SeverityBadge({ severity }) {
  const s = (severity || 'Low').toLowerCase()
  const styles =
    s === 'critical'
      ? 'bg-[#FDE7EC] text-[#9E243B] border-[#D75B70]/45'
      : s === 'high'
      ? 'bg-[#FCECE6] text-[#A94722] border-[#A94722]/35'
      : s === 'medium'
      ? 'bg-[#FDF4E4] text-[#8F6422] border-[#E7B66F]/45'
      : 'bg-[#F2EDF5] text-[#644E70] border-[#D9C7E2]'

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-semibold ${styles}`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current" />
      {severity}
    </span>
  )
}

export function StatusBadge({ status }) {
  const s = (status || 'New').toLowerCase()
  const styles =
    s === 'resolved'
      ? 'bg-[#E6F6F0] text-[#2D7A61] border-[#65B89C]/35'
      : s === 'investigating'
      ? 'bg-[#FDF4E4] text-[#8F6422] border-[#E7B66F]/45'
      : 'bg-[#FBE7F0] text-[#B8326A] border-[#D94F87]/35'

  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 rounded-full border text-xs font-medium ${styles}`}
    >
      {status}
    </span>
  )
}
