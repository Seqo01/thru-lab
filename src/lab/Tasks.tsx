import { useState, useRef, useEffect, type ReactNode } from 'react'
import { ArrowRight, Lightbulb, RotateCcw } from 'lucide-react'
import { fmt, rows, short } from '../replay/data'
import { delay, evaluate, fitsGuard, guard, maxAge, resources, successAge, type Task } from './advanced'
import { markCorrect } from './curriculum'
import { Receipt } from './Examples'
import { Facts, ProofPanel, ResourcePanel, TxPanel } from './Explore'

function Clock({ age }: { age: number }) {
  const end = age + delay
  return (
    <div className="snapshot lesson-panel">
      <div className="bar">
        <span>Client check</span>
        <code>Simulation</code>
      </div>
      <div className="slot-scale" aria-hidden="true">
        <i style={{ width: (age / (maxAge + delay)) * 100 + '%' }} />
        <i style={{ width: (delay / (maxAge + delay)) * 100 + '%' }} />
        <b style={{ left: (guard / (maxAge + delay)) * 100 + '%' }}>{guard}</b>
      </div>
      <Facts
        items={[
          ['Current age', age + ' slots'],
          ['Additional delay', '+ ' + delay + ' slots'],
          ['Age at check', end + ' slots'],
        ]}
      />
      <p className="note" aria-live="polite">
        {fitsGuard(end)
          ? 'Within the client limit. Network acceptance still depends on the available root and other checks.'
          : 'Over the client limit. Fetch a new proof and rebuild the instruction.'}
      </p>
    </div>
  )
}
function picker(view: Task['view']) {
  switch (view) {
    case 'budget':
      return resources.map((item) => item.unit)
    case 'decode':
      return ['Operand', 'Value', 'Counter']
    case 'map':
      return ['Signer', 'Write target']
    case 'age':
      return ['Age in slots']
    default:
      return []
  }
}
export function TaskQuiz({
  question: q,
  finish,
  next,
  standalone,
}: {
  question: Task
  finish: () => void
  next: ReactNode
  standalone: boolean
}) {
  const { view, record: r } = q
  const labels = picker(view)
  const initial =
    view === 'freshness'
      ? ['36']
      : view === 'budget'
        ? resources.map((res) => String(res.requested))
        : labels.map(() => '')
  const [values, set] = useState(initial)
  const [field, inspect] = useState(view === 'map' ? 1 : 2)
  const [hint, show] = useState(false)
  const [result, answer] = useState<string | null>()
  const [saved, save] = useState(true)
  const feedback = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (result !== undefined) feedback.current?.focus()
  }, [result])
  function change(next: string[]) {
    set(next)
    answer(undefined)
  }
  function check() {
    const problem = evaluate(q, values)
    answer(problem)
    if (problem === null) {
      save(markCorrect(q))
      finish()
    }
  }
  const ready = view === 'compare' ? values.length === 2 : values.every((v) => /^(0|[1-9]\d*)$/.test(v))
  const selected = rows.filter((row) => values.includes(row.id))
  const gap =
    selected.length === 2
      ? Math.abs(selected[0].consumedComputeUnits - selected[1].consumedComputeUnits)
      : 0
  const success = {
    freshness:
      'At 24 slots, another eight bring the age to the 32-slot client limit. Fetching a proof closer to use leaves more margin.',
    age:
      'The proof was ' +
      successAge +
      ' slots old at execution. One success cannot establish a universal cutoff.',
    compare:
      'The gap was ' +
      fmt(gap) +
      ' CU. Initialize created the account. Reset reused it. Both paid the same fee.',
    budget:
      'These limits cover the observed work plus your reserve. A different code path could consume more. Setting a limit does not set the fee.',
    map: 'Account 0 signed the request. Trace ran at index 1 and wrote the new state to index 2.',
    decode:
      'Trace subtracted ' +
      r.operand +
      ' from ' +
      r.before?.value +
      '. The event and saved account both show value ' +
      r.after.value +
      ' and counter ' +
      r.after.count +
      '.',
  }
  return (
    <>
      <div className="task">
        <h2>
          {standalone
            ? view === 'budget' || view === 'freshness'
              ? 'Simulation'
              : 'Read the evidence'
            : q.title}
        </h2>
        <p>{q.prompt}</p>
        {view === 'freshness' && (
          <>
            <p className="note">
              Simulation · Trace’s client accepts ages from 0 to {guard} slots before submission. The
              client sets this margin. The network’s acceptance window may differ. The delay is
              illustrative.
            </p>
            <label className="age-control">
              Current proof age <span>{values[0]} slots</span>
              <input
                type="range"
                aria-label="Current proof age"
                aria-valuetext={values[0] + ' slots'}
                min="0"
                max={maxAge}
                step="1"
                value={values[0]}
                onChange={(e) => change([e.target.value])}
              />
            </label>
          </>
        )}
        {view === 'compare' ? (
          <p className="note" aria-live="polite">
            {ready ? 'Difference · ' + fmt(gap) + ' CU' : values.length + ' of 2 selected'} · All eight
            fees were zero.
          </p>
        ) : null}
        {view === 'budget' && <small className="saved">Budget simulation · No VM execution</small>}
        {labels.length > 0 && (
          <div className="lab-inputs">
            {labels.map((label, i) => {
              const update = (value: string) => change(values.map((v, j) => (j === i ? value : v)))
              return (
                <label key={label}>
                  {label}
                  {view === 'map' ? (
                    <select value={values[i]} onChange={(e) => update(e.target.value)}>
                      <option value="">Select index</option>
                      {[r.payer, r.program, ...r.rw].map((addr, j) => (
                        <option key={addr} value={j}>
                          {j} · {short(addr, 5)}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={12}
                      autoComplete="off"
                      value={values[i]}
                      onChange={(e) => {
                        const value = e.target.value
                        if (/^\d*$/.test(value)) update(value.replace(/^0+(?=\d)/, ''))
                      }}
                    />
                  )}
                </label>
              )
            })}
          </div>
        )}
        <div tabIndex={-1} className="prediction" ref={feedback} aria-live="polite">
          {result === null ? (
            <div className="outcome">
              <div className="micro">Challenge complete</div>
              <p>{success[view]}</p>
              {!saved && <small className="saved">Your browser could not save this answer.</small>}
            </div>
          ) : (
            result && <p className="hint-text">{result}</p>
          )}
        </div>
        {hint && result !== null && <p className="hint-text">{q.hint}</p>}
        <div className="actions">
          {result === null ? (
            next
          ) : (
            <button className="action primary" disabled={!ready} onClick={check}>
              Check answer <ArrowRight />
            </button>
          )}
          {result !== undefined && (
            <button
              className="action"
              onClick={() => {
                change(initial)
                show(false)
              }}
            >
              <RotateCcw /> Try again
            </button>
          )}
          {result !== null && (
            <button className="tip" aria-expanded={hint} onClick={() => show(!hint)}>
              <Lightbulb />
              {hint ? 'Hide hint' : 'Get a hint'}
            </button>
          )}
        </div>
      </div>
      <aside>
        <div className="task-data">
          {view === 'freshness' ? (
            <Clock age={Number(values[0])} />
          ) : view === 'age' ? (
            <ProofPanel index={2} />
          ) : view === 'budget' ? (
            <ResourcePanel r={r} />
          ) : view === 'compare' ? (
            <div className="snapshot lesson-panel cu-list">
              <div className="bar">
                <span>Betanet · Consumed</span>
                <code>CU</code>
              </div>
              {rows.map((row) => {
                const active = values.includes(row.id)
                return (
                  <button
                    key={row.id}
                    aria-pressed={active}
                    onClick={() =>
                      change(
                        active ? values.filter((id) => id !== row.id) : [...values.slice(-1), row.id],
                      )
                    }
                  >
                    <span>{row.label}</span>
                    <code>{fmt(row.consumedComputeUnits)}</code>
                  </button>
                )
              })}
            </div>
          ) : (
            <>
              <div className="lab-tabs" role="group" aria-label="Inspect transaction">
                {['Signature', 'Accounts', 'Input', 'Result', 'Event'].map((name, i) => (
                  <button key={name} aria-pressed={field === i} onClick={() => inspect(i)}>
                    {name}
                  </button>
                ))}
              </div>
              <TxPanel r={r} index={field} />
            </>
          )}
        </div>
        {view === 'compare'
          ? selected.map((row) => <Receipt key={row.id} r={row} />)
          : view !== 'freshness' && <Receipt r={r} />}
      </aside>
    </>
  )
}
