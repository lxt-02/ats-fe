interface Bar {
  key: string
  label: string
  value: number
  /** Shown next to the value */
  note?: string
}

/** Horizontal bars of one measure on a common scale; every value is written out, so nothing depends on colour or hover. */
export function BarList({ bars, max = Math.max(1, ...bars.map((bar) => bar.value)) }: { bars: Bar[]; max?: number }) {
  return (
    <ul className="grid gap-1 text-sm">
      {bars.map(({ key, label, value, note }) => (
        <li key={key} title={`${label}: ${value}${note ? ` (${note})` : ''}`} className="grid grid-cols-[minmax(0,1fr)_7rem] items-center gap-x-3 gap-y-1 sm:grid-cols-[minmax(6rem,11rem)_minmax(0,1fr)_7rem] rounded-sm py-1 hover:bg-muted/60">
          <span className="col-span-2 truncate sm:col-span-1">{label}</span>
          <span aria-hidden className="border-l">
            <span className="block h-4 rounded-r-sm bg-primary" style={{ width: `${(value / max) * 100}%`, minWidth: value > 0 ? 2 : 0 }} />
          </span>
          <span className="tabular-nums">
            <span className="font-medium">{value}</span>
            {note && <span className="text-muted-foreground"> · {note}</span>}
          </span>
        </li>
      ))}
    </ul>
  )
}
