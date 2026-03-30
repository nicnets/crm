import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Users, MessageSquare, TrendingUp, Calendar, AlertCircle } from 'lucide-react'

interface StatsCardsProps {
  stats: {
    totalLeads: number
    repliedToday: number
    interested: number
    meetingsBooked: number
    overdueTasks: number
  }
}

const CARDS = [
  { key: 'totalLeads',     label: 'Total Leads',      icon: Users,         color: 'text-blue-600' },
  { key: 'repliedToday',   label: 'Replied (today)',  icon: MessageSquare, color: 'text-yellow-600' },
  { key: 'interested',     label: 'Interested',       icon: TrendingUp,    color: 'text-green-600' },
  { key: 'meetingsBooked', label: 'Meetings Booked',  icon: Calendar,      color: 'text-purple-600' },
  { key: 'overdueTasks',   label: 'Overdue Tasks',    icon: AlertCircle,   color: 'text-red-600' },
] as const

export default function StatsCards({ stats }: StatsCardsProps) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
      {CARDS.map(({ key, label, icon: Icon, color }) => (
        <Card key={key}>
          <CardHeader className="pb-1 pt-4 px-4">
            <CardTitle className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
              <Icon className={`w-3.5 h-3.5 ${color}`} />
              {label}
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <p className="text-2xl font-bold">{stats[key].toLocaleString()}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
