interface RepStat {
  id: string
  name: string
  leadsAssigned: number
  emailsSent: number
  repliesRcvd: number
  dealsWon: number
  wonValue: number
}

interface RepLeaderboardProps {
  reps: RepStat[]
}

export default function RepLeaderboard({ reps }: RepLeaderboardProps) {
  if (reps.length === 0) {
    return <p className="text-sm text-muted-foreground text-center py-8">No rep data yet</p>
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border text-left text-xs text-muted-foreground">
            <th className="pb-2 pr-4 font-medium">Rep</th>
            <th className="pb-2 pr-4 font-medium text-right">Leads</th>
            <th className="pb-2 pr-4 font-medium text-right">Emails Sent</th>
            <th className="pb-2 pr-4 font-medium text-right">Replies</th>
            <th className="pb-2 pr-4 font-medium text-right">Won</th>
            <th className="pb-2 font-medium text-right">Pipeline Value</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {reps.map((rep, i) => (
            <tr key={rep.id} className="hover:bg-muted/30 transition-colors">
              <td className="py-2 pr-4">
                <div className="flex items-center gap-2">
                  {i === 0 && <span className="text-xs">🥇</span>}
                  {i === 1 && <span className="text-xs">🥈</span>}
                  {i === 2 && <span className="text-xs">🥉</span>}
                  <span className="font-medium">{rep.name}</span>
                </div>
              </td>
              <td className="py-2 pr-4 text-right tabular-nums">{rep.leadsAssigned.toLocaleString()}</td>
              <td className="py-2 pr-4 text-right tabular-nums">{rep.emailsSent.toLocaleString()}</td>
              <td className="py-2 pr-4 text-right tabular-nums">{rep.repliesRcvd.toLocaleString()}</td>
              <td className="py-2 pr-4 text-right tabular-nums font-medium">{rep.dealsWon}</td>
              <td className="py-2 text-right tabular-nums font-medium">
                {rep.wonValue > 0
                  ? `$${rep.wonValue.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`
                  : '—'
                }
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
