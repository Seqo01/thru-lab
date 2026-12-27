type Observation = { after: { value: string; count: string }; consumedComputeUnits: number }
export const metrics = ['State value', 'Counter', 'Compute'] as const
export type Metric = (typeof metrics)[number]
export function series(rows: Observation[], metric: Metric) {
  // Only these eight measured quantities are converted to chart coordinates.
  // General-purpose C engine arithmetic and receipt decoding stay in bigint.
  const values = rows.map((row) =>
    metric === 'Compute'
      ? row.consumedComputeUnits
      : Number(metric === 'Counter' ? row.after.count : row.after.value),
  )
  const max = Math.max(1, ...values)
  const floor = metric === 'Compute' ? Math.floor(Math.min(...values) / 100) * 100 : 0
  const interval =
    metric === 'Compute' ? Math.max(1, Math.ceil((max - floor) / 400)) * 100 : Math.ceil(max / 4)
  const ticks =
    metric === 'Counter'
      ? Array.from({ length: max + 1 }, (_, i) => i)
      : Array.from({ length: 5 }, (_, i) => floor + i * interval)
  const ceiling = ticks[ticks.length - 1]
  const points = values.map((value, i) => ({
    x: (100 * i) / (values.length - 1),
    y: 100 * (1 - (value - floor) / (ceiling - floor)),
    value,
  }))
  // Horizontal tangents prevent the guide from overshooting either observation.
  const line = points
    .map(({ x, y }, i) => {
      if (!i) return 'M0 ' + y
      const prev = points[i - 1]
      const d = (x - prev.x) * 0.4
      return 'C' + (prev.x + d) + ' ' + prev.y + ' ' + (x - d) + ' ' + y + ' ' + x + ' ' + y
    })
    .join(' ')
  return { points, ticks, floor, ceiling, line }
}
