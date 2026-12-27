import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  ArrowRight,
  X,
  CircleCheck,
  CircleAlert,
  ChevronRight,
  BadgeCheck,
  Check,
  PanelRight,
  Plus,
  Minus,
  RotateCcw,
  Asterisk,
  Flag,
} from 'lucide-react'
import { type Row, type Match, fmt, short } from './data'
import { CopyButton, Icon, Scan } from './ui'

function Field({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="field">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  )
}
export function Inspector({
  row,
  match,
  inspect,
  failed,
}: {
  row: Row
  match?: Match
  inspect: (i: number) => void
  failed: boolean
}) {
  const Operation = [Flag, Flag, Plus, Minus, Asterisk, RotateCcw][row.tag]
  return (
    <section className="inspector" aria-label="Selected transaction">
      <div className="detail-head">
        <div className="op" key={row.id} aria-live="polite">
          <div className="op-icon">
            <Operation />
          </div>
          <div>
            <h2>
              {row.label}
              <span className="status">
                <Check /> Finalized
              </span>
            </h2>
            <div className="sub">
              Slot {fmt(row.slot)} <i />
              <button title={row.signature} onClick={() => inspect(0)}>
                {short(row.signature, 7)}
              </button>
              <CopyButton value={row.signature} />
            </div>
          </div>
        </div>
        <div className="links">
          <Scan sig={row.signature} />
          <button className="secondary" onClick={() => inspect(0)}>
            <PanelRight />
            Inspect
          </button>
        </div>
      </div>
      <div className="stats">
        <button onClick={() => inspect(2)}>
          State value
          <b>
            {row.before?.value ?? '—'}
            <ArrowRight />
            {row.after.value}
          </b>
        </button>
        <button onClick={() => inspect(2)}>
          Counter
          <b>
            {row.before?.count ?? '—'}
            <ArrowRight />
            {row.after.count}
          </b>
        </button>
        <button onClick={() => inspect(1)}>
          Compute
          <b>
            {fmt(row.consumedComputeUnits)} <small>CU</small>
          </b>
        </button>
        <button onClick={() => inspect(1)}>
          Fee
          <b>
            {row.fee} <small>raw</small>
          </b>
        </button>
        <button onClick={() => inspect(2)}>
          Events
          <b>
            {row.eventsCount} <small>emitted</small>
          </b>
        </button>
        <button className="verification" onClick={() => inspect(3)}>
          WASM verification
          <b className={match?.ok ? 'good' : match || failed ? 'bad' : ''}>
            {match?.ok ? <BadgeCheck /> : match || failed ? <CircleAlert /> : <CircleCheck />}
            {match?.ok ? 'Matched' : match ? 'Mismatch' : failed ? 'Unavailable' : 'Checking…'}
            <ChevronRight />
          </b>
        </button>
      </div>
    </section>
  )
}
function Bytes({ label, value }: { label: string; value: string }) {
  return (
    <div className="bytes">
      <h3>
        {label} <small>{value.length / 2} bytes</small>
        <CopyButton value={value} />
      </h3>
      <code>{value}</code>
    </div>
  )
}
export function Evidence({
  row,
  match,
  initial,
  close,
}: {
  row: Row
  match?: Match
  initial: number
  close: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [tab, set] = useState(initial)
  useEffect(() => {
    dialog.current?.showModal()
  }, [])
  return (
    <dialog
      ref={dialog}
      aria-label="Transaction details"
      onClose={close}
      onClick={(e) => {
        if (e.target === dialog.current) close()
      }}
    >
      <div>
        <div className="bar">
          <h2>{row.label}</h2>
          <Icon title="Close" onClick={close}>
            <X />
          </Icon>
        </div>
        <p>Recorded Betanet transaction · Slot {fmt(row.slot)}</p>
        <div className="signature">
          <code>{row.signature}</code>
          <CopyButton value={row.signature} />
        </div>
        <div className="tabs">
          {['Instruction', 'Execution', 'State & event', 'WASM'].map((title, i) => (
            <button key={title} aria-pressed={tab === i} onClick={() => set(i)}>
              {title}
            </button>
          ))}
        </div>
        {tab === 0 ? (
          <>
            <dl>
              <Field label="Operation">
                {row.event.operation} · Tag {row.tag}
              </Field>
              {row.tag !== 5 && <Field label="Operand">{row.operand}</Field>}
              <Field label="0 · Fee payer">
                {row.payer}
                <CopyButton value={row.payer} />
              </Field>
              <Field label="1 · Program">
                {row.program}
                <CopyButton value={row.program} />
              </Field>
              <Field label="2 · Writable">
                {row.rw[0]}
                <CopyButton value={row.rw[0]} />
              </Field>
            </dl>
            <Bytes label="Instruction" value={row.instructionHex} />
          </>
        ) : tab === 1 ? (
          <dl>
            <Field label="Compute units">{fmt(row.consumedComputeUnits)}</Field>
            <Field label="Memory units">{row.consumedMemoryUnits}</Field>
            <Field label="State units">{row.consumedStateUnits}</Field>
            <Field label="Fee · raw">{row.fee}</Field>
            <Field label="Nonce">{row.nonce}</Field>
            <Field label="Block offset">{row.blockOffset}</Field>
            <Field label="VM error">{row.vmError}</Field>
            <Field label="User error">{row.userErrorCode}</Field>
            <Field label="Execution result">{row.executionResult}</Field>
          </dl>
        ) : tab === 2 ? (
          <>
            <dl>
              <Field label="Event">
                {row.event.operation} · Account {row.event.index}
              </Field>
              <Field label="Initial value">{row.event.initial}</Field>
              <Field label="Value">
                {row.before?.value ?? 'Uninitialized'} <ArrowRight /> {row.event.value}
              </Field>
              <Field label="Counter">
                {row.before?.count ?? '—'} <ArrowRight /> {row.event.count}
              </Field>
            </dl>
            <p>State and counter show the recorded values before and after this transaction.</p>
            <Bytes label="Event" value={row.event.hex} />
            {row.beforeHex && <Bytes label="Account before" value={row.beforeHex} />}
            <Bytes label="Account after" value={row.afterHex} />
          </>
        ) : match ? (
          <>
            <p>
              Local C engine · trace_step runs on the recorded input. The state excludes the 33-byte
              account header. The event is reconstructed from the instruction and WASM output.
            </p>
            <dl>
              {[
                ['Account state', match.account],
                ['Event bytes', match.sameEvent],
                ['Overall result', match.ok],
              ].map(([key, ok]) => (
                <Field label={key} key={String(key)}>
                  <span className={ok ? 'good' : 'bad'}>{ok ? 'Match' : 'Mismatch'}</span>
                </Field>
              ))}
            </dl>
            <Bytes label="On-chain state" value={row.afterHex.slice(66)} />
            <Bytes label="WASM state" value={match.out} />
            <Bytes label="On-chain event" value={row.event.hex} />
            <Bytes label="Reconstructed event" value={match.encoded} />
            <a className="jump" href={'/playground?step=' + row.id}>
              Open in playground <ChevronRight />
            </a>
          </>
        ) : (
          <p>WASM results unavailable.</p>
        )}
        <Scan sig={row.signature} />
      </div>
    </dialog>
  )
}
