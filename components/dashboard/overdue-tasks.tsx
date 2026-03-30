import Link from 'next/link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { formatDistanceToNowStrict } from 'date-fns'
import { AlertCircle } from 'lucide-react'

interface OverdueTask {
  id: string
  title: string
  dueAt: Date
  lead: { id: string; email: string; firstName: string | null; lastName: string | null }
}

export default function OverdueTasks({ tasks }: { tasks: OverdueTask[] }) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-500" />
          Overdue Tasks
          {tasks.length > 0 && (
            <Badge variant="destructive" className="text-xs">{tasks.length}</Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="px-4 pb-4">
        {tasks.length === 0 ? (
          <p className="text-sm text-muted-foreground">All caught up!</p>
        ) : (
          <ul className="space-y-2">
            {tasks.map((task) => {
              const name = [task.lead.firstName, task.lead.lastName].filter(Boolean).join(' ')
              return (
                <li key={task.id} className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link
                      href={`/leads/${task.lead.id}`}
                      className="text-sm font-medium hover:underline truncate block"
                    >
                      {task.title}
                    </Link>
                    <p className="text-xs text-muted-foreground">{name || task.lead.email}</p>
                  </div>
                  <span className="text-xs text-red-500 shrink-0">
                    {formatDistanceToNowStrict(task.dueAt, { addSuffix: true })}
                  </span>
                </li>
              )
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
