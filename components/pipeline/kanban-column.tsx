'use client'

import { useDroppable } from '@dnd-kit/core'
import { cn } from '@/lib/utils'
import KanbanCard, { type KanbanLead } from './kanban-card'
import Link from 'next/link'

interface KanbanColumnProps {
  status: string
  label: string
  dot: string
  leads: KanbanLead[]
  activeId: string | null
}

export default function KanbanColumn({
  status,
  label,
  dot,
  leads,
  activeId,
}: KanbanColumnProps) {
  const { setNodeRef, isOver } = useDroppable({ id: status })

  return (
    <div className="flex flex-col w-[220px] shrink-0">
      {/* Column header */}
      <div className="flex items-center gap-2 mb-2 px-1">
        <span className={cn('w-2 h-2 rounded-full shrink-0', dot)} />
        <span className="text-sm font-medium truncate">{label}</span>
        <span className="text-xs text-muted-foreground ml-auto">{leads.length}</span>
      </div>

      {/* Drop zone */}
      <div
        ref={setNodeRef}
        className={cn(
          'flex-1 flex flex-col gap-2 p-2 rounded-lg min-h-[120px] transition-colors',
          isOver ? 'bg-accent ring-1 ring-primary/30' : 'bg-muted/40',
        )}
      >
        {leads.map((lead) => (
          <KanbanCard
            key={lead.id}
            lead={lead}
            isDragging={activeId === lead.id}
          />
        ))}

        {leads.length === 0 && (
          <p className="text-xs text-muted-foreground text-center py-6 italic">Empty</p>
        )}

        {leads.length >= 30 && (
          <Link
            href={`/leads?status=${status}`}
            className="text-xs text-center text-muted-foreground hover:text-foreground py-1"
          >
            View all →
          </Link>
        )}
      </div>
    </div>
  )
}
