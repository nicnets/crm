interface FunnelStage {
  status: string
  label: string
  count: number
  dropOff: number
}

interface ConversionFunnelProps {
  stages: FunnelStage[]
}

const MAX_BAR = 100

export default function ConversionFunnel({ stages }: ConversionFunnelProps) {
  const maxCount = Math.max(...stages.map((s) => s.count), 1)

  return (
    <div className="space-y-2">
      {stages.map((stage, i) => (
        <div key={stage.status}>
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="font-medium">{stage.label}</span>
            <span className="text-muted-foreground tabular-nums">
              {stage.count.toLocaleString()}
              {i > 0 && stage.dropOff > 0 && (
                <span className="text-destructive ml-2">↓ {stage.dropOff}%</span>
              )}
            </span>
          </div>
          <div className="h-6 bg-muted rounded overflow-hidden">
            <div
              className="h-full bg-primary/80 rounded transition-all"
              style={{ width: `${Math.round((stage.count / maxCount) * MAX_BAR)}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}
