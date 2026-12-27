import { useState } from 'react'
import { ArrowRight, Check, ChevronRight, Database } from 'lucide-react'
import { rows, fmt, short, type Match } from '../replay/data'
import { fromHex } from '../replay/engine'
import { CopyButton, Scan } from '../replay/ui'
import { checkAccess, type Gates, type RecordRow, type Choice } from './curriculum'
import { Source } from './Source'

type Props = { r: RecordRow }
export function Receipt({ r }: Props) {
  return (
    <div className="receipt">
      <div className="bar">
        <h3>Verified Betanet record</h3>
        <Scan sig={r.signature} />
      </div>
      <p>
        {r.label} · Slot {fmt(r.slot)} · {fmt(r.consumedComputeUnits)} CU
      </p>
      <div className="bar">
        <a href={'/replay?step=' + r.id}>
          Replay step {r.id} <ArrowRight />
        </a>
        <a href={'/replay?signature=' + r.signature}>
          Inspect transaction <ChevronRight />
        </a>
      </div>
    </div>
  )
}
export function Comparison({ r, match }: Props & { match: Match }) {
  return (
    <>
      <div className="comparison">
        <div>
          <span>State</span>
          <span>Value</span>
          <span>Counter</span>
        </div>
        <div>
          <span>Before</span>
          <b>{r.before?.value}</b>
          <b>{r.before?.count}</b>
        </div>
        <div>
          <span>Local WASM</span>
          <b>{match.value}</b>
          <b>{match.count}</b>
        </div>
        <div>
          <span>Verified Betanet</span>
          <b>{r.after.value}</b>
          <b>{r.after.count}</b>
        </div>
      </div>
      <p className="match">
        <Check />
        State and reconstructed event match
      </p>
      <p className="note">
        Thru saved the state and emitted an event, a message about the update. We compared the 25 state
        bytes from WASM and the 37 event bytes reconstructed from that state and the instruction.
      </p>
    </>
  )
}
export function Code({ r, branch }: Props & { branch: string }) {
  return (
    <>
      <Source branch={branch} />
      <div className="context">
        <span>Trace program</span>
        <code title={r.program}>
          {short(r.program)} <CopyButton value={r.program} />
        </code>
      </div>
      <p className="note">
        This C code powers the deployed Trace program. Your browser runs only its precompiled state logic
        in WebAssembly.
      </p>
    </>
  )
}
export function Instruction({ r }: Props) {
  const [index, select] = useState(0)
  const raw = fromHex(r.instructionHex)
  const data = new DataView(raw.buffer)
  const fields = [
    [
      'Operation',
      r.instructionHex.slice(0, 2),
      'Trace maps tag ' +
        data.getUint8(0) +
        ' to ' +
        r.event.operation +
        '. Other programs can define different tags.',
    ],
    [
      'Account',
      r.instructionHex.slice(2, 6),
      'Index ' + data.getUint16(1, true) + ' points to the writable state account in this transaction.',
    ],
    [
      'Operand',
      r.instructionHex.slice(6),
      'Trace reads these eight bytes starting with the least significant byte. The input is ' +
        data.getBigUint64(3, true) +
        '.',
    ],
  ]
  return (
    <div className="snapshot lesson-panel">
      <div className="bar">
        <span>Instruction data</span>
        <code>{raw.length} bytes</code>
      </div>
      <div className="byte-groups">
        {fields.map(([label, bytes], i) => (
          <button key={label} aria-pressed={index === i} onClick={() => select(i)}>
            {label}
            <code>{bytes.match(/../g)?.join(' ')}</code>
          </button>
        ))}
      </div>
      <p className="note" aria-live="polite">
        {fields[index][2]}
      </p>
    </div>
  )
}
export function EventPanel({ r }: Props) {
  const [event, set] = useState(true)
  return (
    <div className="snapshot lesson-panel">
      <div className="switcher">
        <button aria-pressed={event} onClick={() => set(true)}>
          Event
        </button>
        <button aria-pressed={!event} onClick={() => set(false)}>
          State account
        </button>
      </div>
      <p>
        {event
          ? 'An event is a message for apps watching the program. Trace emitted one for this update.'
          : 'The program saved the new value for the next call.'}
      </p>
      <dl>
        <div>
          <dt>{event ? 'Operation' : 'Initial'}</dt>
          <dd>{event ? r.event.operation : r.after.initial}</dd>
        </div>
        <div>
          <dt>Value</dt>
          <dd>{event ? r.event.value : r.after.value}</dd>
        </div>
        <div>
          <dt>Counter</dt>
          <dd>{event ? r.event.count : r.after.count}</dd>
        </div>
      </dl>
      <details>
        <summary>View {event ? 'event' : 'account'} bytes</summary>
        <code>{event ? r.event.hex : r.afterHex}</code>
      </details>
    </div>
  )
}
export function Accounts({ r }: Props) {
  const [index, set] = useState(0)
  const roles = [
    [
      'Fee payer',
      r.payer,
      'The payer signs and covers any fee. This transaction cost ' +
        r.fee +
        ' raw units. Trace checks this identity against the authority stored in the state account.',
    ],
    [
      'Program',
      r.program,
      'This account identifies the code ThruVM runs. Trace owns the state account and can update its data when the required checks pass.',
    ],
    [
      'State account',
      r.rw[0],
      'Trace reads the value here. This account is listed as writable. Trace must also check its owner and authority, then request write access from the VM.',
    ],
  ]
  return (
    <div className="snapshot lesson-panel">
      <div className="bar">
        <span>
          <Database /> Transaction accounts
        </span>
        <code>{r.label}</code>
      </div>
      <div className="roles">
        {roles.map(([role, address], i) => (
          <button key={role} aria-pressed={index === i} onClick={() => set(i)}>
            <b>{i}</b>
            {role}
            <code>{short(address, 6)}</code>
          </button>
        ))}
      </div>
      <p className="note" aria-live="polite">
        {roles[index][2]}
      </p>
      <div className="context">
        <code>
          {roles[index][1]}
          <CopyButton value={roles[index][1]} />
        </code>
      </div>
    </div>
  )
}
function History({ r }: Props) {
  return (
    <div className="snapshot lesson-panel">
      <h3>Account history</h3>
      {rows.slice(0, Number(r.id)).map((item) => (
        <a key={item.id} className="history-link" href={'/replay?step=' + item.id}>
          {item.id} · {item.label}
          <small>
            {item.before?.value ?? 'Empty'} → {item.after.value}
          </small>
          <ChevronRight />
        </a>
      ))}
    </div>
  )
}
export function Evidence({ question: q, checked }: { question: Choice; checked: boolean }) {
  const r = q.record
  if (q.view === 'scenario')
    return (
      <div className="snapshot lesson-panel">
        <span className="micro">Educational simulation</span>
        <h3>Proposed state update</h3>
        <p>
          Access · Read-only
          <br />
          Owner · Trace
          <br />
          Authority · Payer mismatch
        </p>
        <p className="note">This is a hypothetical permissions check. No transaction was executed.</p>
      </div>
    )
  return (
    <>
      {q.example && <Snapshot r={r} />}
      {q.view === 'instruction' && <Instruction r={r} />}
      {q.view === 'event' && <EventPanel r={r} />}
      {q.view === 'history' && <History r={r} />}
      {q.view === 'accounts' && <Accounts r={r} />}
      {(!q.example || checked) && <Receipt r={r} />}
      {q.example && <Code r={r} branch={q.example.branch} />}
    </>
  )
}
const switches: [keyof Gates, string, string, string][] = [
  ['writable', 'Transaction access', 'Writable', 'Read-only'],
  ['owner', 'State account owner', 'Trace', 'Other program'],
  ['authority', 'Payer vs. stored authority', 'Matches', 'Mismatch'],
]
export function Simulator({ onPass }: { onPass: () => void }) {
  const [gates, set] = useState<Gates>({ writable: false, owner: true, authority: true })
  const allowed = checkAccess(gates)
  return (
    <div className="snapshot lesson-panel simulator">
      <span className="micro">Educational simulation</span>
      <h3>Can Trace update this account?</h3>
      {switches.map(([key, label, yes, no]) => (
        <button
          key={key}
          role="switch"
          aria-checked={gates[key]}
          onClick={() => {
            const next = { ...gates, [key]: !gates[key] }
            set(next)
            if (checkAccess(next)) onPass()
          }}
        >
          {label}
          <strong>{gates[key] ? yes : no}</strong>
          <i />
        </button>
      ))}
      <div aria-live="polite">
        <h3 className={allowed ? 'good' : 'review'}>
          {allowed ? 'Three checks passed' : 'Write blocked'}
        </h3>
        <p className="note">
          {allowed
            ? 'Trace could request writable memory next. The real VM also enforces other requirements.'
            : [
                !gates.writable && 'The transaction permits reads only.',
                !gates.owner && 'Only the owner program can modify this account’s data.',
                !gates.authority && 'Trace rejects a payer that differs from the saved authority.',
              ]
                .filter(Boolean)
                .join(' ')}
        </p>
      </div>
    </div>
  )
}

const fieldNames = { value: 'Value', count: 'Counter', initial: 'Initial' }
const definitions = {
  value: 'The number currently saved in this account. The program reads it as s->value.',
  count: 'The number of updates since initialization. Each successful change adds one to s->count.',
  initial: 'The starting number, stored as s->initial. Reset copies this back into the value.',
}
const fields = ['value', 'count', 'initial'] as const
export function Snapshot({ r }: Props) {
  const [selected, set] = useState<(typeof fields)[number]>()
  return (
    <div className="snapshot">
      <div className="bar">
        <span>
          <Database /> Account before {r.label}
        </span>
        <code title={r.rw[0]}>
          {short(r.rw[0], 6)} <CopyButton value={r.rw[0]} />
        </code>
      </div>
      <dl>
        {fields.map((key) => (
          <div key={key}>
            <dt>
              <button
                aria-expanded={key === selected}
                onClick={() => set(key === selected ? undefined : key)}
              >
                {fieldNames[key]}
              </button>
            </dt>
            <dd>{r.before?.[key]}</dd>
          </div>
        ))}
      </dl>
      {selected && (
        <p className="note" role="status">
          {definitions[selected]}
        </p>
      )}
    </div>
  )
}
