interface CampaignStat {
  id: string
  name: string
  status: string
  total: number
  replyRate: number
  interestedRate: number
  wonRate: number
  won: number
}

interface CampaignTableProps {
  campaigns: CampaignStat[]
}

function Pct({ value }: { value: number }) {
  const color =
    value >= 20 ? 'text-emerald-600 dark:text-emerald-400' :
    value >= 10 ? 'text-yellow-600 dark:text-yellow-400' :
                  'text-muted-foreground'
  return <span className={color}>{value}%</span>
}

export default function CampaignTable({ campaigns }: CampaignTableProps) {
  if (campaigns.length === 0) {
    return <p className="text-sm text-muted-foreground text-center py-8">No campaigns yet</p>
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border text-left text-xs text-muted-foreground">
            <th className="pb-2 pr-4 font-medium">Campaign</th>
            <th className="pb-2 pr-4 font-medium text-right">Leads</th>
            <th className="pb-2 pr-4 font-medium text-right">Reply Rate</th>
            <th className="pb-2 pr-4 font-medium text-right">Interested</th>
            <th className="pb-2 pr-4 font-medium text-right">Won Rate</th>
            <th className="pb-2 font-medium text-right">Won</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {campaigns.map((c) => (
            <tr key={c.id} className="hover:bg-muted/30 transition-colors">
              <td className="py-2 pr-4">
                <div className="font-medium truncate max-w-[200px]">{c.name}</div>
                <div className="text-xs text-muted-foreground capitalize">{c.status}</div>
              </td>
              <td className="py-2 pr-4 text-right tabular-nums">{c.total.toLocaleString()}</td>
              <td className="py-2 pr-4 text-right tabular-nums"><Pct value={c.replyRate} /></td>
              <td className="py-2 pr-4 text-right tabular-nums"><Pct value={c.interestedRate} /></td>
              <td className="py-2 pr-4 text-right tabular-nums"><Pct value={c.wonRate} /></td>
              <td className="py-2 text-right tabular-nums font-medium">{c.won}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
