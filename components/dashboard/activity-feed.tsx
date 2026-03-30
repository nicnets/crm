import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { formatDistanceToNow } from 'date-fns'
import {
  Mail, MailOpen, MessageSquare, Calendar, Ban,
  TrendingUp, UserCheck, RefreshCw, Activity,
} from 'lucide-react'

interface ActivityItem {
  id: string
  type: string
  createdAt: Date
  lead: { id: string; email: string; firstName: string | null; lastName: string | null }
  user: { name: string } | null
}

const TYPE_META: Record<string, { icon: React.ElementType; label: string; color: string }> = {
  email_sent:       { icon: Mail,         label: 'Email sent',          color: 'text-blue-500' },
  email_opened:     { icon: MailOpen,     label: 'Email opened',        color: 'text-indigo-500' },
  reply_received:   { icon: MessageSquare,label: 'Replied',             color: 'text-yellow-600' },
  meeting_booked:   { icon: Calendar,     label: 'Meeting booked',      color: 'text-purple-500' },
  bounced:          { icon: Ban,          label: 'Bounced',             color: 'text-red-500' },
  unsubscribed:     { icon: Ban,          label: 'Unsubscribed',        color: 'text-red-400' },
  status_changed:   { icon: TrendingUp,   label: 'Status changed',      color: 'text-green-500' },
  note_added:       { icon: UserCheck,    label: 'Note added',          color: 'text-gray-500' },
  auto_reply:       { icon: RefreshCw,    label: 'Auto-reply received', color: 'text-gray-400' },
}

export default function ActivityFeed({ activities }: { activities: ActivityItem[] }) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <Activity className="w-4 h-4" />
          Recent Activity
        </CardTitle>
      </CardHeader>
      <CardContent className="px-4 pb-4">
        {activities.length === 0 ? (
          <p className="text-sm text-muted-foreground">No activity yet</p>
        ) : (
          <ul className="space-y-2.5">
            {activities.map((a) => {
              const meta = TYPE_META[a.type] ?? { icon: Activity, label: a.type, color: 'text-gray-400' }
              const Icon = meta.icon
              const name = [a.lead.firstName, a.lead.lastName].filter(Boolean).join(' ') || a.lead.email
              return (
                <li key={a.id} className="flex items-start gap-2.5">
                  <Icon className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${meta.color}`} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm leading-snug">
                      <span className="font-medium">{meta.label}</span>
                      {' · '}
                      <Link href={`/leads/${a.lead.id}`} className="hover:underline">
                        {name}
                      </Link>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatDistanceToNow(a.createdAt, { addSuffix: true })}
                      {a.user && ` · ${a.user.name}`}
                    </p>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
