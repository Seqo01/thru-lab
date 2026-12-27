import { lazy, Suspense, useEffect, useReducer, useRef, useState } from 'react'
import { Maximize, Minimize, Minus, Plus, Scan, Mouse, Hand } from 'lucide-react'
import { initial, reducer } from './simulation/transfer'
import { Header, Panel, Playback } from './ui/Controls'
import type { CameraActions } from './scene/Scene'

const Scene = lazy(() => import('./scene/Scene'))

export default function App() {
  const [webgl] = useState(() => {
    const gl = document.createElement('canvas').getContext('webgl2')
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return !!gl
  })
  const [state, dispatch] = useReducer(reducer, initial)
  const camera = useRef<CameraActions>(null)
  const [full, setFull] = useState(false)
  const [expanded, setExpanded] = useState(false)
  useEffect(() => {
    if (!state.playing) return
    let previous = performance.now()
    let id: number
    function tick(now: number) {
      dispatch({ type: 'tick', value: Math.max(now - previous, 0) })
      previous = now
      id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [state.playing])
  useEffect(() => {
    const update = () => setFull(!!document.fullscreenElement)
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExpanded(false)
    }
    document.addEventListener('fullscreenchange', update)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('fullscreenchange', update)
      document.removeEventListener('keydown', escape)
    }
  }, [])
  async function fullscreen() {
    if (full) await document.exitFullscreen()
    else if (expanded) setExpanded(false)
    else {
      try {
        await document.documentElement.requestFullscreen()
      } catch {
        setExpanded(true)
      }
    }
  }
  const controls = { state, dispatch }
  return (
    <main className={expanded ? 'expanded' : ''}>
      <Header />
      <section className="workspace">
        <Panel {...controls} />
        <div className="viewport" aria-label="Interactive token transfer scene">
          {webgl ? (
            <>
              <Suspense fallback={<div className="loading">Loading scene…</div>}>
                <Scene state={state} controls={camera} />
              </Suspense>
              <div className="camera tools">
                <button title="Zoom in" onClick={() => camera.current?.zoom(1.2)}>
                  <Plus />
                </button>
                <button title="Zoom out" onClick={() => camera.current?.zoom(1 / 1.2)}>
                  <Minus />
                </button>
                <button title="Reset camera" onClick={() => camera.current?.reset()}>
                  <Scan />
                </button>
                <button title={full || expanded ? 'Exit fullscreen' : 'Fullscreen'} onClick={fullscreen}>
                  {full || expanded ? <Minimize /> : <Maximize />}
                </button>
              </div>
              <div className="hint">
                <Mouse />
                <span>Drag to orbit</span>
                <i />
                Scroll to zoom
              </div>
              <div className="touch-hint">
                <Hand />
                Drag to orbit · Pinch to zoom
              </div>
            </>
          ) : (
            <div className="loading">WebGL 2 unavailable. Use the controls to simulate a transfer.</div>
          )}
        </div>
      </section>
      <Playback {...controls} />
    </main>
  )
}
