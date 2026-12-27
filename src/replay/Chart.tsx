import { useState, lazy, Suspense } from 'react'
import { Activity, Box, ChartSpline, Cpu, Maximize2, Minimize2, ListOrdered } from 'lucide-react'
import { fmt, rows } from './data'
import { metrics, series, type Metric } from './chart'
import { Icon } from './ui'
const Ribbon = lazy(() => import('./Scene'))
const symbols = [Activity, ListOrdered, Cpu]

export default function Chart({
  index,
  select,
  expanded,
  expand,
}: {
  index: number
  select: (i: number) => void
  expanded: boolean
  expand: () => void
}) {
  const [metric, set] = useState<Metric>('State value')
  const [model, show] = useState(false)
  const [hover, preview] = useState(-1)
  const { points, ticks, floor, ceiling, line } = series(rows, metric)
  const active = hover < 0 ? index : hover
  const selected = points[index]
  const unit = metric === 'Compute' ? ' CU' : ''
  return (
    <section className="chart" aria-label="Transaction history">
      <div className="chart-bar">
        {model ? (
          <strong>State ribbon</strong>
        ) : (
          <div className="switcher" role="group" aria-label="Chart metric">
            {metrics.map((name, i) => {
              const Symbol = symbols[i]
              return (
                <button key={name} aria-pressed={metric === name} onClick={() => set(name)}>
                  <Symbol />
                  {name}
                </button>
              )
            })}
          </div>
        )}
        <div className="view-tools">
          <span>
            Step <b>{index + 1}</b> of {rows.length}
          </span>
          <Icon
            title={model ? 'Show chart' : 'Explore in 3D'}
            onClick={() => {
              show(!model)
              preview(-1)
            }}
          >
            {model ? <ChartSpline /> : <Box />}
          </Icon>
          <Icon title={expanded ? 'Exit focus view' : 'Focus view'} onClick={expand}>
            {expanded ? <Minimize2 /> : <Maximize2 />}
          </Icon>
        </div>
      </div>
      {model ? (
        <div className="stage">
          <Suspense fallback={<p>Loading 3D view…</p>}>
            <Ribbon index={index} select={select} />
          </Suspense>
        </div>
      ) : (
        <div
          className={metric === 'Compute' ? 'plot compute' : 'plot'}
          key={metric}
          onPointerLeave={() => preview(-1)}
        >
          {ticks.map((t) => (
            <div
              key={t}
              className="gridline"
              style={{ bottom: ((t - floor) / (ceiling - floor)) * 100 + '%' }}
            >
              <span>{fmt(t)}</span>
            </div>
          ))}
          <svg aria-hidden="true" className="series" viewBox="0 0 100 100" preserveAspectRatio="none">
            <defs>
              <linearGradient id="wash" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="currentColor" stopOpacity=".16" />
                <stop offset="100%" stopColor="currentColor" stopOpacity=".012" />
              </linearGradient>
            </defs>
            <path className="fill" d={line + ' V100 H0 Z'} fill="url(#wash)" />
            <path className="trace" d={line} fill="none" vectorEffect="non-scaling-stroke" />
          </svg>
          <div className="future" style={{ left: selected.x + '%' }} />
          <div className="cursor" style={{ left: selected.x + '%', top: selected.y + '%' }} />
          {points.map(({ x, y, value }, i) => {
            const row = rows[i]
            return (
              <button
                key={row.id}
                className={'point ' + (i > index ? 'later' : '') + (active === i ? ' highlight' : '')}
                style={{ left: x + '%' }}
                onClick={() => {
                  select(i)
                  preview(-1)
                }}
                onPointerEnter={(e) => {
                  if (e.pointerType === 'mouse') preview(i)
                }}
                onFocus={(e) => {
                  if (e.currentTarget.matches(':focus-visible')) preview(i)
                }}
                onBlur={() => preview(-1)}
                aria-label={'Step ' + row.id + ', ' + row.label + ', ' + metric + ' ' + fmt(value) + unit}
                aria-current={index === i ? 'step' : undefined}
              >
                <span className="mark" style={{ top: y + '%' }}>
                  <span className="number">
                    {fmt(value)}
                    {active === i && unit}
                  </span>
                </span>
                <span className="axis">
                  <span>{row.label}</span>
                  <small>0{row.id}</small>
                </span>
              </button>
            )
          })}
        </div>
      )}
    </section>
  )
}
