import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { TrendingUp } from 'lucide-react'

interface FunnelStage {
  label: string
  count: number
  status: string
}

export default function ConversionSnapshot({ stages }: { stages: FunnelStage[] }) {
  const maxCount = Math.max(...stages.map((s) => s.count), 1)

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <TrendingUp className="w-4 h-4" />
          Conversion Funnel
        </CardTitle>
      </CardHeader>
      <CardContent className="px-4 pb-4 space-y-2">
        {stages.map((stage, i) => {
          const pct = maxCount > 0 ? (stage.count / maxCount) * 100 : 0
          const dropOff =
            i > 0 && stages[i - 1].count > 0
              ? Math.round((1 - stage.count / stages[i - 1].count) * 100)
              : null

          return (
            <div key={stage.status}>
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs text-muted-foreground">{stage.label}</span>
                <div className="flex items-center gap-2">
                  {dropOff !== null && (
                    <span className="text-[11px] text-red-400">-{dropOff}%</span>
                  )}
                  <span className="text-xs font-medium tabular-nums w-10 text-right">
                    {stage.count.toLocaleString()}
                  </span>
                </div>
              </div>
              <div className="h-2 bg-muted rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary rounded-full transition-all"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          )
        })}
      </CardContent>
    </Card>
  )
}
