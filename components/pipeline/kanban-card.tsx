'use client'

import { useDraggable } from '@dnd-kit/core'
import { CSS } from '@dnd-kit/utilities'
import { cn } from '@/lib/utils'
import Link from 'next/link'
import { format, isPast } from 'date-fns'
import { Clock, User } from 'lucide-react'

export interface KanbanLead {
  id: string
  firstName: string | null
  lastName: string | null
  email: string
  company: string | null
  title: string | null
  status: string
  nextActionAt: string | null
  lastActivityAt: string | null
  assignedTo: { id: string; name: string } | null
}

interface KanbanCardProps {
  lead: KanbanLead
  /** true when this card is being dragged (hide original) */
  isDragging?: boolean
  /** true when rendering inside DragOverlay */
  overlay?: boolean
}

export default function KanbanCard({ lead, isDragging, overlay }: KanbanCardProps) {
  const { attributes, listeners, setNodeRef, transform } = useDraggable({
    id: lead.id,
    data: { status: lead.status },
  })

  const style =
    !overlay && transform ? { transform: CSS.Translate.toString(transform) } : undefined

  const name =
    [lead.firstName, lead.lastName].filter(Boolean).join(' ') || lead.email

  const overdue = lead.nextActionAt && isPast(new Date(lead.nextActionAt))

  return (
    <div
      ref={overlay ? undefined : setNodeRef}
      style={style}
      {...(overlay ? {} : { ...listeners, ...attributes })}
      className={cn(
        'bg-background rounded-md border border-border p-2.5 text-xs shadow-sm',
        !overlay && 'cursor-grab active:cursor-grabbing select-none',
        isDragging && 'opacity-30',
        overlay && 'shadow-xl rotate-1',
      )}
    >
      <Link
        href={`/leads/${lead.id}`}
        onClick={(e) => {
          // don't navigate when dragging
          if (!overlay) e.preventDefault()
        }}
        className="block"
      >
        <div className="font-medium truncate">{name}</div>
        {lead.company && (
          <div className="text-muted-foreground truncate mt-0.5">{lead.company}</div>
        )}
        {lead.title && (
          <div className="text-muted-foreground truncate">{lead.title}</div>
        )}
      </Link>
      <div className="flex items-center gap-1 mt-1.5 text-muted-foreground">
        {lead.nextActionAt && (
          <span className={cn('flex items-center gap-1', overdue && 'text-destructive font-medium')}>
            <Clock className="w-3 h-3" />
            {format(new Date(lead.nextActionAt), 'MMM d')}
          </span>
        )}
        {lead.assignedTo && (
          <span className="ml-auto flex items-center gap-1 truncate max-w-[70px]">
            <User className="w-3 h-3 shrink-0" />
            {lead.assignedTo.name.split(' ')[0]}
          </span>
        )}
      </div>
    </div>
  )
}
