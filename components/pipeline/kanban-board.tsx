'use client'

import { useState, useCallback } from 'react'
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  type DragStartEvent,
  type DragEndEvent,
} from '@dnd-kit/core'
import KanbanColumn from './kanban-column'
import KanbanCard, { type KanbanLead } from './kanban-card'

export const STATUSES = [
  { status: 'new',            label: 'New',            dot: 'bg-slate-400' },
  { status: 'contacted',      label: 'Contacted',      dot: 'bg-blue-400' },
  { status: 'replied',        label: 'Replied',        dot: 'bg-yellow-400' },
  { status: 'interested',     label: 'Interested',     dot: 'bg-emerald-400' },
  { status: 'meeting_booked', label: 'Meeting Booked', dot: 'bg-purple-400' },
  { status: 'won',            label: 'Won',            dot: 'bg-green-500' },
  { status: 'lost',           label: 'Lost',           dot: 'bg-red-400' },
  { status: 'unsubscribed',   label: 'Unsubscribed',   dot: 'bg-gray-400' },
  { status: 'bounced',        label: 'Bounced',        dot: 'bg-orange-400' },
]

interface KanbanBoardProps {
  initialLeads: KanbanLead[]
}

export default function KanbanBoard({ initialLeads }: KanbanBoardProps) {
  const [leads, setLeads] = useState<KanbanLead[]>(initialLeads)
  const [activeId, setActiveId] = useState<string | null>(null)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
  )

  const activeLead = activeId ? leads.find((l) => l.id === activeId) ?? null : null

  // Group leads by status (max 30 per column)
  const byStatus = STATUSES.reduce<Record<string, KanbanLead[]>>((acc, { status }) => {
    acc[status] = leads.filter((l) => l.status === status).slice(0, 30)
    return acc
  }, {})

  const handleDragStart = useCallback(({ active }: DragStartEvent) => {
    setActiveId(String(active.id))
  }, [])

  const handleDragEnd = useCallback(
    async ({ active, over }: DragEndEvent) => {
      setActiveId(null)
      if (!over) return

      const leadId = String(active.id)
      const newStatus = String(over.id)
      const lead = leads.find((l) => l.id === leadId)

      if (!lead || lead.status === newStatus) return

      // Optimistic update
      setLeads((prev) =>
        prev.map((l) => (l.id === leadId ? { ...l, status: newStatus } : l)),
      )

      try {
        const res = await fetch(`/api/leads/${leadId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: newStatus }),
        })
        if (!res.ok) throw new Error('Failed to update')
      } catch {
        // Revert on failure
        setLeads((prev) =>
          prev.map((l) => (l.id === leadId ? { ...l, status: lead.status } : l)),
        )
      }
    },
    [leads],
  )

  return (
    <DndContext
      sensors={sensors}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div className="flex gap-3 overflow-x-auto pb-4 min-h-[calc(100vh-160px)]">
        {STATUSES.map(({ status, label, dot }) => (
          <KanbanColumn
            key={status}
            status={status}
            label={label}
            dot={dot}
            leads={byStatus[status] ?? []}
            activeId={activeId}
          />
        ))}
      </div>

      <DragOverlay dropAnimation={null}>
        {activeLead ? <KanbanCard lead={activeLead} overlay /> : null}
      </DragOverlay>
    </DndContext>
  )
}
