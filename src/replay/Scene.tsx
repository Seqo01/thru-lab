import { useEffect, useRef, useState } from 'react'
import { Minus, Plus, RotateCcw, Mouse, ArrowRight, Move3d } from 'lucide-react'
import { rows } from './data'
import { Icon } from './ui'
import type { studio } from './studio'

export default function Scene({ index, select }: { index: number; select: (i: number) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const controller = useRef<ReturnType<typeof studio> | null>(null)
  const handler = useRef(select)
  handler.current = select
  const current = useRef(index)
  current.current = index
  const tooltip = useRef<HTMLDivElement>(null)
  const [hover, over] = useState(-1)
  const [error, fail] = useState(false)
  const row = rows[hover]
  useEffect(() => {
    let mounted = true
    import('./studio')
      .then(({ studio }) => {
        if (!mounted) return
        controller.current = studio(
          canvas.current!,
          current.current,
          (i) => handler.current(i),
          (i, x, y) => {
            over(i)
            if (i < 0 || !tooltip.current) return
            tooltip.current.style.left =
              Math.max(8, Math.min(canvas.current!.clientWidth - 172, x + 16)) + 'px'
            tooltip.current.style.top = (y < 98 ? y + 14 : y - 85) + 'px'
          },
        )
      })
      .catch(() => {
        if (mounted) fail(true)
      })
    return () => {
      mounted = false
      controller.current?.dispose()
    }
  }, [])
  useEffect(() => {
    controller.current?.select(index)
  }, [index])
  return (
    <>
      <canvas
        ref={canvas}
        tabIndex={0}
        role="group"
        className="metal"
        aria-label="Eight-segment state ribbon. Click to select, drag or use WASD to orbit, pinch or scroll to zoom."
      />
      {error && (
        <p role="alert" className="render-error">
          3D view unavailable. Select a transaction on the timeline.
        </p>
      )}
      <div ref={tooltip} className="hover" hidden={!row}>
        {row && (
          <>
            <strong>
              0{row.id} &nbsp; {row.label}
            </strong>
            <span>
              {row.before?.value ?? '—'} <ArrowRight /> {row.after.value}
            </span>
          </>
        )}
      </div>
      <div className="hint">
        <Mouse />
        Drag to rotate <i /> Scroll to zoom
      </div>
      <div className="touch">
        <Move3d /> Drag to rotate
      </div>
      <div className="camera">
        <Icon title="Zoom out" onClick={() => controller.current?.zoom(0.85)}>
          <Minus />
        </Icon>
        <Icon title="Zoom in" onClick={() => controller.current?.zoom(1 / 0.85)}>
          <Plus />
        </Icon>
        <Icon title="Reset view" onClick={() => controller.current?.reset()}>
          <RotateCcw />
        </Icon>
      </div>
    </>
  )
}
