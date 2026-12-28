import { lazy, Suspense, useState } from 'react'
import { ArrowRight, ArrowUpRight, Play, RotateCcw } from 'lucide-react'
import { decode, fromHex, hex, max, ops, errors } from './engine'
import { fmt, rows, type Runtime } from './data'
import { Source } from '../lab/Source'
import { Scan } from './ui'

const Editor = lazy(() => import('../compiler/Editor'))

function prior(index: number) {
  const before = rows[index]?.beforeHex
  return before ? fromHex(before).slice(33) : new Uint8Array(25)
}
type Entry = { label: string; result: string; code: number; matched?: number }
export default function Playground({
  runtime,
  failed,
  step,
}: {
  runtime?: Runtime
  failed: boolean
  step: number
}) {
  const [editCode, showEditor] = useState(
    () => new URLSearchParams(location.search).get('mode') === 'edit',
  )
  const [state, set] = useState(() => prior(step))
  const [base, load] = useState(step)
  const [tag, op] = useState(rows[step].tag)
  const [value, edit] = useState(rows[step].operand)
  const [history, log] = useState<Entry[]>([])
  const invalid = tag !== 5 && (!/^\d{1,20}$/.test(value) || BigInt(value) > max)
  const current = decode(state)
  function reset(i: number) {
    load(i)
    set(prior(i))
    op(rows[i]?.tag ?? 1)
    edit(rows[i]?.operand ?? '9')
    log([])
  }
  function run() {
    if (!runtime || invalid) return
    const n = tag === 5 ? 0n : BigInt(value)
    const result = runtime.run(state, tag, n)
    const i = rows.findIndex(
      (r, i) => r.tag === tag && BigInt(r.operand) === n && hex(prior(i)) === hex(state),
    )
    const label = ops[tag] + (tag === 5 ? '' : '(' + n + ')')
    log((prev) =>
      [
        {
          label,
          result: result.code ? errors[result.code] || 'Error ' + result.code : result.value,
          code: result.code,
          matched:
            i < 0
              ? undefined
              : runtime.matches[i].ok && hex(result.state) === runtime.matches[i].out
                ? i
                : -1,
        },
        ...prev,
      ].slice(0, 100),
    )
    if (result.code === 0) {
      set(result.state)
      if (i >= 0 && rows[i + 1]) {
        op(rows[i + 1].tag)
        edit(rows[i + 1].operand)
      } else if (tag === 1) {
        op(2)
        edit('1')
      }
    }
  }
  const match = history[0]?.matched
  return (
    <main className="page sandbox">
      <div className="bar">
        <h1>C playground</h1>
        <a href="/lab">
          Token transfer lab <ArrowUpRight />
        </a>
      </div>
      <div className="switcher play-modes" role="group" aria-label="Playground mode">
        <button aria-pressed={!editCode} onClick={() => showEditor(false)}>
          Run examples
        </button>
        <button aria-pressed={editCode} onClick={() => showEditor(true)}>
          Edit C
        </button>
      </div>
      {editCode ? (
        <Suspense fallback={<p role="status">Opening editor…</p>}>
          <Editor />
        </Suspense>
      ) : (
        <>
          <p>
            Run the precompiled Trace state logic locally in WebAssembly. No wallet or network writes.
          </p>
          <div className="layout">
            <aside>
              <div className="bar">
                <h2>Program input</h2>
                <button className="copy" title="Restore starting state" onClick={() => reset(base)}>
                  <RotateCcw /> Restore
                </button>
              </div>
              <label>
                Starting state
                <select value={base} onChange={(e) => reset(+e.target.value)}>
                  <option value={-1}>Empty account</option>
                  {rows.map((r, i) => (
                    <option key={r.id} value={i}>
                      0{r.id} · Before {r.label}
                    </option>
                  ))}
                </select>
              </label>
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  run()
                }}
              >
                <label>
                  Operation
                  <select value={tag} onChange={(e) => op(+e.target.value)}>
                    {ops.map(
                      (name, i) =>
                        i > 0 && (
                          <option key={name} value={i}>
                            {name}
                          </option>
                        ),
                    )}
                  </select>
                </label>
                <label>
                  Operand · u64
                  <input
                    inputMode="numeric"
                    disabled={tag === 5}
                    value={tag === 5 ? '0' : value}
                    onChange={(e) => edit(e.target.value)}
                  />
                </label>
                {invalid && <p role="alert">Enter an integer from 0 to {fmt(max)}.</p>}
                <button className="run" disabled={!runtime || invalid}>
                  <Play /> Run locally
                </button>
                {failed && <p role="alert">WASM engine unavailable. Reload to try again.</p>}
              </form>
              <details>
                <summary>C source · engine.c</summary>
                <Source />
              </details>
            </aside>
            <article>
              <div className="bar">
                <h2>Local account</h2>
                <code>trace_step()</code>
              </div>
              <div className="metrics">
                {['Value', 'Counter', 'Initial'].map((name, i) => (
                  <div key={name}>
                    {name}
                    <b>{state[0] ? [current.value, current.count, current.initial][i] : '—'}</b>
                  </div>
                ))}
              </div>
              <code className="payload">{hex(state)}</code>
              <section aria-live="polite">
                <h3>Betanet comparison</h3>
                {match === undefined ? (
                  <p>
                    {history.length
                      ? 'No recorded transaction for this input and starting state.'
                      : 'Run a recorded input to compare state and event bytes.'}
                  </p>
                ) : match < 0 ? (
                  <p className="bad">Result differs from Betanet.</p>
                ) : (
                  <>
                    <p className="good">State & reconstructed event match · {rows[match].label}</p>
                    <Scan sig={rows[match].signature} />
                  </>
                )}
              </section>
              <section>
                <h3>Execution history</h3>
                {!history.length && <p>Run an operation to see its result here.</p>}
                {history.map((e, i) => (
                  <div className="entry" key={history.length - i}>
                    <code>{e.label}</code>
                    <ArrowRight />
                    <code className={e.code ? 'bad' : ''}>{e.result}</code>
                  </div>
                ))}
              </section>
            </article>
          </div>
        </>
      )}
    </main>
  )
}
