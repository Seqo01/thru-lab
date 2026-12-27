import { lazy, Suspense, useState, useEffect } from 'react'
import { Box, ChevronDown, Pause, Play, SkipBack, SkipForward } from 'lucide-react'
import { rows, ready, short, type Runtime } from './data'
import { CopyButton, Icon } from './ui'
import { Evidence, Inspector } from './Inspector'
import Chart from './Chart'
import { route, found, initial } from '../lab/routes'

const Live = lazy(() => import('../trace/Inspector'))
const Playground = lazy(() => import('./Playground'))
const last = rows.length - 1

function Replay({ runtime, failed }: { runtime?: Runtime; failed: boolean }) {
  const [index, choose] = useState(initial < 0 ? last : initial)
  const [playing, play] = useState(false)
  const [speed, rate] = useState(1)
  const [tab, show] = useState(found >= 0 ? 0 : -1)
  const [expanded, expand] = useState(false)
  const row = rows[index],
    match = runtime?.matches[index]
  function select(i: number) {
    play(false)
    choose(Math.max(0, Math.min(i, last)))
  }
  function toggle() {
    if (!playing && index === last) choose(0)
    play(!playing)
  }
  function inspect(i: number) {
    play(false)
    show(i)
  }
  useEffect(() => {
    if (index !== found)
      history.replaceState(null, '', index === last ? '/replay' : '/replay?step=' + (index + 1))
    else history.replaceState(null, '', '/replay?signature=' + encodeURIComponent(row.signature))
    if (!playing) return
    const id = setTimeout(() => (index === last ? play(false) : choose(index + 1)), 3000 / speed)
    return () => clearTimeout(id)
  }, [index, playing, speed])
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        document.querySelector('dialog[open]') ||
        e.altKey ||
        e.metaKey ||
        e.ctrlKey ||
        /INPUT|SELECT/.test((e.target as Element).tagName)
      )
        return
      if (e.key === 'Escape') expand(false)
      if (e.key === 'ArrowRight') select(index + 1)
      if (e.key === 'ArrowLeft') select(index - 1)
      if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault()
        toggle()
      }
    }
    const pause = () => play(false)
    window.addEventListener('keydown', key)
    document.querySelector('.palette')?.addEventListener('focusin', pause)
    return () => {
      window.removeEventListener('keydown', key)
      document.querySelector('.palette')?.removeEventListener('focusin', pause)
    }
  })
  return (
    <main className={'replay wrap' + (expanded ? ' expanded' : '')}>
      <div className="intro">
        <div>
          <h1>Transaction replay</h1>
          <div className="sub">
            <Box />
            Trace program <code title={row.program}>{short(row.program, 7)}</code>
            <CopyButton value={row.program} />
            <i />8 transactions
          </div>
        </div>
        <div className="controls" data-position={String(index + 1).padStart(2, '0') + ' / 08'}>
          <Icon title="Previous transaction" disabled={!index} onClick={() => select(index - 1)}>
            <SkipBack />
          </Icon>
          <button
            type="button"
            className="play"
            title={playing ? 'Pause' : 'Play from ' + (index === last ? 'start' : 'current step')}
            onClick={toggle}
          >
            {playing ? <Pause /> : <Play />}
            {playing ? 'Pause' : 'Play'}
          </button>
          <Icon title="Next transaction" disabled={index === last} onClick={() => select(index + 1)}>
            <SkipForward />
          </Icon>
          <label className="speed">
            <select aria-label="Playback speed" value={speed} onChange={(e) => rate(+e.target.value)}>
              {[0.5, 1, 1.5, 2].map((n) => (
                <option key={n} value={n}>
                  {n}×
                </option>
              ))}
            </select>
            <ChevronDown />
          </label>
        </div>
      </div>
      <Chart index={index} select={select} expanded={expanded} expand={() => expand(!expanded)} />
      <Inspector row={row} match={match} inspect={inspect} failed={failed} />
      {tab >= 0 && <Evidence row={row} match={match} initial={tab} close={() => show(-1)} />}
    </main>
  )
}
export default function Workbench() {
  const [runtime, set] = useState<Runtime>()
  const [failed, fail] = useState(false)
  useEffect(() => {
    ready.then(set).catch(() => fail(true))
  }, [])
  return (
    <>
      <Suspense fallback={<p className="page">Loading…</p>}>
        {route === 'live' ? (
          <Live />
        ) : route === 'playground' ? (
          <Playground runtime={runtime} failed={failed} step={Math.max(0, initial)} />
        ) : (
          <Replay runtime={runtime} failed={failed} />
        )}
      </Suspense>
    </>
  )
}
