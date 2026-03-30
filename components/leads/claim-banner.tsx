'use client'

import { AlertTriangle } from 'lucide-react'

export default function ClaimBanner({ lockedByName }: { lockedByName: string }) {
  return (
    <div className="flex items-center gap-2 px-4 py-2.5 bg-yellow-50 border border-yellow-200 rounded-lg text-sm text-yellow-800">
      <AlertTriangle className="w-4 h-4 shrink-0" />
      <span>
        <strong>{lockedByName}</strong> is currently viewing this lead
      </span>
    </div>
  )
}
