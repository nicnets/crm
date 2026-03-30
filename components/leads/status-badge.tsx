import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

export const STATUS_STYLES: Record<string, string> = {
  new:            'bg-gray-100 text-gray-700 border-gray-200',
  contacted:      'bg-blue-50 text-blue-700 border-blue-200',
  replied:        'bg-yellow-50 text-yellow-700 border-yellow-200',
  interested:     'bg-green-50 text-green-700 border-green-200',
  meeting_booked: 'bg-purple-50 text-purple-700 border-purple-200',
  won:            'bg-emerald-50 text-emerald-700 border-emerald-200',
  lost:           'bg-red-50 text-red-700 border-red-200',
  unsubscribed:   'bg-orange-50 text-orange-700 border-orange-200',
  bounced:        'bg-red-50 text-red-600 border-red-200',
}

export const STATUS_LABELS: Record<string, string> = {
  new:            'New',
  contacted:      'Contacted',
  replied:        'Replied',
  interested:     'Interested',
  meeting_booked: 'Meeting Booked',
  won:            'Won',
  lost:           'Lost',
  unsubscribed:   'Unsubscribed',
  bounced:        'Bounced',
}

export default function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border',
        STATUS_STYLES[status] ?? 'bg-gray-100 text-gray-600 border-gray-200'
      )}
    >
      {STATUS_LABELS[status] ?? status}
    </span>
  )
}
