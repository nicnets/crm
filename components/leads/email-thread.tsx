'use client'

import { formatDistanceToNow, format } from 'date-fns'
import { Mail, MessageSquare, RefreshCw, Ban, Calendar, TrendingUp } from 'lucide-react'
import { cn } from '@/lib/utils'

interface Activity {
  id: string
  type: string
  direction: string | null
  subject: string | null
  body: string | null
  fromEmail: string | null
  toEmail: string | null
  threadId: string | null
  createdAt: string
  user: { name: string } | null
}

const TYPE_ICON: Record<string, React.ElementType> = {
  email_sent:     Mail,
  email_opened:   Mail,
  reply_received: MessageSquare,
  auto_reply:     RefreshCw,
  bounced:        Ban,
  unsubscribed:   Ban,
  meeting_booked: Calendar,
  status_changed: TrendingUp,
  note_added:     MessageSquare,
}

const EMAIL_TYPES = new Set(['email_sent', 'reply_received', 'auto_reply'])

export default function EmailThread({ activities }: { activities: Activity[] }) {
  // Group by threadId, preserving order
  const threads: Record<string, Activity[]> = {}
  const threadOrder: string[] = []
  const nonThread: Activity[] = []

  for (const a of activities) {
    if (EMAIL_TYPES.has(a.type) && a.threadId) {
      if (!threads[a.threadId]) {
        threads[a.threadId] = []
        threadOrder.push(a.threadId)
      }
      threads[a.threadId].push(a)
    } else {
      nonThread.push(a)
    }
  }

  // Merge into a flat timeline sorted by first activity in thread
  const items: Array<{ type: 'thread'; id: string; messages: Activity[] } | { type: 'event'; activity: Activity }> = []

  const allActivities = [...activities]
  allActivities.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())

  const seenThreads = new Set<string>()
  for (const a of allActivities) {
    if (EMAIL_TYPES.has(a.type) && a.threadId) {
      if (!seenThreads.has(a.threadId)) {
        seenThreads.add(a.threadId)
        items.push({ type: 'thread', id: a.threadId, messages: threads[a.threadId] })
      }
    } else {
      items.push({ type: 'event', activity: a })
    }
  }

  return (
    <div className="space-y-3">
      {items.map((item, i) => {
        if (item.type === 'thread') {
          return <ThreadGroup key={item.id} messages={item.messages} />
        }
        return <EventRow key={item.activity.id} activity={item.activity} />
      })}
    </div>
  )
}

function ThreadGroup({ messages }: { messages: Activity[] }) {
  const subject = messages[0]?.subject ?? '(no subject)'

  return (
    <div className="border rounded-lg overflow-hidden">
      <div className="px-3 py-2 bg-muted/50 border-b text-xs font-medium text-muted-foreground">
        {subject}
      </div>
      <div className="divide-y">
        {messages.map((msg) => (
          <EmailBubble key={msg.id} activity={msg} />
        ))}
      </div>
    </div>
  )
}

function EmailBubble({ activity: a }: { activity: Activity }) {
  const isInbound = a.direction === 'inbound'

  return (
    <div className={cn('px-4 py-3', isInbound ? 'bg-blue-50/50' : 'bg-white')}>
      <div className="flex items-center justify-between mb-1.5">
        <div className="flex items-center gap-2">
          <span className={cn(
            'text-xs font-medium px-1.5 py-0.5 rounded',
            isInbound ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-700'
          )}>
            {isInbound ? 'Inbound' : 'Outbound'}
          </span>
          <span className="text-xs text-muted-foreground">
            {isInbound ? a.fromEmail : (a.user?.name ?? a.fromEmail ?? 'You')}
          </span>
        </div>
        <span className="text-xs text-muted-foreground">
          {format(new Date(a.createdAt), 'MMM d, h:mm a')}
        </span>
      </div>
      {a.body && (
        <p className="text-sm whitespace-pre-wrap text-foreground">{a.body}</p>
      )}
    </div>
  )
}

function EventRow({ activity: a }: { activity: Activity }) {
  const Icon = TYPE_ICON[a.type] ?? Mail
  return (
    <div className="flex items-start gap-2.5 px-1 py-1">
      <Icon className="w-3.5 h-3.5 mt-0.5 text-muted-foreground shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="text-sm">
          {a.type === 'note_added' ? (
            <span className="text-foreground">{a.body}</span>
          ) : (
            <span className="text-muted-foreground">{a.type.replace(/_/g, ' ')}</span>
          )}
          {a.user && (
            <span className="text-muted-foreground text-xs"> · {a.user.name}</span>
          )}
        </p>
      </div>
      <span className="text-xs text-muted-foreground shrink-0">
        {formatDistanceToNow(new Date(a.createdAt), { addSuffix: true })}
      </span>
    </div>
  )
}
