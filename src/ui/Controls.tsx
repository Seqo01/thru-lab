import { memo, useEffect, useRef, useState, type Dispatch } from 'react'
import { ArrowDownUp, ArrowUpRight, Check, ChevronDown, Pause, Play, RotateCcw, X } from 'lucide-react'
import {
  describeFrame,
  duration,
  format,
  other,
  parseAmount,
  stages,
  validate,
  type State,
  type Account,
  type reducer,
} from '../simulation/transfer'

type Props = { state: State; dispatch: Dispatch<Parameters<typeof reducer>[1]> }

export const Header = memo(function Header() {
  const docs = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState(false)
  const menu = useRef<HTMLDivElement>(null)
  useEffect(() => {
    function outside(e: Event) {
      if (!menu.current?.contains(e.target as Node)) setOpen(false)
    }
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [])
  return (
    <header>
      <a className="brand" href="/" title="Return to Thru Lab" style={{color:"inherit",textDecoration:"none"}}>
        <img src="/mark.svg" alt="" />
        Thru Lab
      </a>
      <nav>
        <div className="experiments" ref={menu}>
          <button aria-expanded={open} onClick={() => setOpen(!open)}>
            Experiments <ChevronDown />
          </button>
          {open && (
            <div className="menu">
              <button onClick={() => setOpen(false)}>
                <Check /> Token Transfer
              </button>
            </div>
          )}
        </div>
        <button onClick={() => docs.current?.showModal()}>
          <span>Documentation</span>
          <b>Docs</b> <ArrowUpRight />
        </button>
      </nav>
      <div className="mode">
        <i /> Simulation mode
      </div>
      <dialog ref={docs} aria-labelledby="doc-title">
        <button title="Close documentation" onClick={() => docs.current?.close()}>
          <X />
        </button>
        <div className="eyebrow">Thru Lab / Guide</div>
        <h2 id="doc-title">Token Transfer</h2>
        <p>
          Explore a simplified transfer between two simulated accounts. Thru Lab is an independent
          learning project. The four stages illustrate concepts and do not describe exact Thru protocol
          internals.
        </p>
        <ol>
          <li>
            <strong>Prepare</strong> — Choose accounts and an amount in THRU.
          </li>
          <li>
            <strong>Authorize</strong> — The sender lights up to illustrate approval. No signature is
            requested.
          </li>
          <li>
            <strong>Transfer</strong> — Follow the cube through the rings.
          </li>
          <li>
            <strong>Complete</strong> — The recipient lights up. Balances change once when playback
            finishes.
          </li>
        </ol>
        <p>
          Drag the timeline to preview a moment. Play resumes from that point or restarts from the end.
          Replay preserves settled balances. Run Simulation starts a new transfer. Editing the form
          clears the current playback.
        </p>
        <p>
          Everything runs locally. Reload to restore the initial balances. No wallet, network
          transactions or real tokens are involved.
        </p>
      </dialog>
    </header>
  )
})

function AccountPicker({ name, label, state, dispatch }: Props & { name: Account; label: string }) {
  return (
    <div className="field">
      <label htmlFor={label}>{label}</label>
      <div className="account">
        <span className={'avatar ' + name}>
          <span />
        </span>
        <div>
          <strong>{name}</strong>
          <small>
            Available <span>{format(state.balances[name])} THRU</span>
          </small>
        </div>
        <ChevronDown />
        <select
          id={label}
          value={name}
          disabled={state.playing}
          onChange={() => dispatch({ type: 'swap' })}
        >
          <option>Alice</option>
          <option>Bob</option>
        </select>
      </div>
    </div>
  )
}

export function Panel({ state, dispatch }: Props) {
  const error = validate(state)
  const settled = state.status === 'settled' && state.time === duration
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        dispatch({ type: 'run' })
      }}
    >
      <div className="eyebrow">Experiment 01</div>
      <h1>Token Transfer</h1>
      <AccountPicker name={state.sender} label="Sender" state={state} dispatch={dispatch} />
      <div className="swap">
        <button
          disabled={state.playing}
          type="button"
          title="Swap direction"
          onClick={() => dispatch({ type: 'swap' })}
        >
          <ArrowDownUp />
        </button>
      </div>
      <AccountPicker name={other(state.sender)} label="Recipient" state={state} dispatch={dispatch} />
      <div className="field amount">
        <label htmlFor="amount">Amount</label>
        <div className="entry">
          <input
            id="amount"
            autoComplete="off"
            inputMode="decimal"
            maxLength={16}
            placeholder="0"
            disabled={state.playing}
            value={state.amount}
            aria-invalid={!!error}
            onChange={(e) => dispatch({ type: 'edit', amount: e.target.value.replace(',', '.') })}
          />
          <button
            type="button"
            disabled={state.playing}
            onClick={() =>
              dispatch({ type: 'edit', amount: String(state.balances[state.sender] / 100) })
            }
          >
            Max
          </button>
          <span>
            <img src="/mark.svg" alt="" />
            THRU
          </span>
        </div>
      </div>
      <div className={error && state.status !== 'settled' ? 'message error' : 'message'} role="status">
        {settled ? (
          <>
            <Check />
            Transferred {format(parseAmount(state.amount))} THRU to {other(state.sender)}
          </>
        ) : state.status === 'settled' ? (
          'Replay · Balances unchanged'
        ) : (
          error
        )}
      </div>
      <button className="run" disabled={!!error || state.playing}>
        <Play fill="currentColor" />
        {state.playing ? 'Running simulation…' : 'Run Simulation'}
      </button>
    </form>
  )
}

function clock(time: number) {
  const secs = Math.floor(time / 1000)
  return Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0')
}
export function Playback({ state, dispatch }: Props) {
  const { progress, stage } = describeFrame(state)
  const disabled = state.status !== 'settled' && !!validate(state)
  const seek = (value: number) => dispatch({ type: 'seek', value })
  return (
    <footer>
      <div className="transport">
        <button
          className="play"
          disabled={disabled}
          title={state.playing ? 'Pause' : 'Play'}
          onClick={() => dispatch({ type: 'toggle' })}
        >
          {state.playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
        </button>
        <button disabled={disabled} title="Replay" onClick={() => dispatch({ type: 'replay' })}>
          <RotateCcw />
        </button>
        <div className="clock">
          {clock(state.time)} <span>/</span> {clock(duration)}
        </div>
      </div>
      <div className="timeline">
        <div className="track">
          <div style={{ width: progress * 100 + '%' }} />
        </div>
        <input
          aria-label="Simulation timeline"
          disabled={disabled}
          type="range"
          min={0}
          max={duration}
          step={10}
          value={state.time}
          onChange={(e) => seek(+e.target.value)}
        />
        {stages.map((item) => (
          <button
            key={item.name}
            disabled={disabled}
            className={item === stage ? 'current' : item.start < progress ? 'past' : ''}
            style={{ left: item.start * 100 + '%' }}
            onClick={() => seek(item.start * duration)}
          >
            <i />
            {item.name}
          </button>
        ))}
      </div>
      <div className="speed">
        {state.speed}× <ChevronDown />
        <select
          aria-label="Playback speed"
          value={state.speed}
          onChange={(e) => dispatch({ type: 'speed', value: +e.target.value })}
        >
          {[0.5, 1, 1.5, 2].map((v) => (
            <option key={v} value={v}>
              {v}×
            </option>
          ))}
        </select>
      </div>
    </footer>
  )
}
