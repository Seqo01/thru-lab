import { useEffect, useState, useRef, useLayoutEffect } from 'react'
import { Play, RotateCcw, ArrowRight } from 'lucide-react'
import { paint } from '../lab/Source'
import { rows } from '../replay/data'
import { errors } from '../replay/engine'
import { compareEdit, original } from './compile'
import './editor.css'

const twice =
  'if (n > (UINT64_MAX -\n         s->value) / 2)\n    return TRACE_OVERFLOW;\nnext = s->value + 2 * n;'
const record = rows[5]
export default function Editor() {
  const [code, setCode] = useState(original)
  const [status, notify] = useState('')
  const [error, fail] = useState('')
  const [pair, show] = useState<Awaited<ReturnType<typeof compareEdit>>>()
  const paintLayer = useRef<HTMLPreElement>(null)
  const editor = useRef<HTMLTextAreaElement>(null)
  const syncScroll = () => {
    if (editor.current && paintLayer.current) {
      paintLayer.current.scrollTop = editor.current.scrollTop
      paintLayer.current.scrollLeft = editor.current.scrollLeft
    }
  }
  useLayoutEffect(syncScroll, [code])
  const controller = useRef<AbortController | null>(null)
  useEffect(() => () => controller.current?.abort(), [])
  function change(text: string) {
    controller.current?.abort()
    setCode(text)
    show(undefined)
    fail('')
    notify('')
  }
  async function run() {
    const task = new AbortController()
    controller.current = task
    notify('Loading WCC…')
    show(undefined)
    fail('')
    try {
      const result = await compareEdit(code, task.signal, notify)
      if (!task.signal.aborted) show(result)
    } catch (e) {
      if (!task.signal.aborted) fail(e instanceof Error ? e.message : 'Unable to run the compiler.')
    } finally {
      if (!task.signal.aborted) notify('')
    }
  }
  return (
    <>
      <p>
        Edit Add for Replay step 6. Your code runs locally when you press Run. The example account stays
        unchanged.
      </p>
      <div className="layout c-work">
        <div>
          <div className="bar">
            <h2>Calculation</h2>
            <button onClick={() => change(original)}>
              <RotateCcw /> Reset
            </button>
          </div>
          <div className="c-box">
            <code>
              {paint('case TRACE_ADD:')}
              <br />
              {paint('  if (n > UINT64_MAX - s->value)')}
              <br />
              {paint('    return TRACE_OVERFLOW;')}
            </code>
            <div className="edit-lines">
              <pre ref={paintLayer} aria-hidden="true">
                {paint(code)}
                {'\n'}
              </pre>
              <textarea
                ref={editor}
                aria-label="Add calculation in C"
                aria-describedby="constraints"
                spellCheck={false}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                wrap="off"
                maxLength={1024}
                value={code}
                onChange={(e) => change(e.target.value)}
                onScroll={syncScroll}
              />
            </div>
            <code>{paint('  break;')}</code>
          </div>
          <div className="bar c-actions">
            <button className="run" disabled={!!status || !code.trim()} onClick={run}>
              <Play />
              Run
            </button>
            <button onClick={() => change(twice)}>Try double input</button>
          </div>
          <p id="constraints">
            Use C statements only, up to 1,024 ASCII characters. The overflow guard stays in place. No
            headers, braces or comments.
          </p>
          {error && (
            <pre tabIndex={0} className="compiler-error" role="alert">
              {error}
            </pre>
          )}
        </div>
        <article>
          <h2>Local comparison</h2>
          <div className="metrics">
            {[
              ['Starting value', record.before?.value],
              ['Input · n', record.operand],
              ['Counter', record.before?.count],
            ].map(([k, v]) => (
              <div key={k}>
                {k}
                <b>{v}</b>
              </div>
            ))}
          </div>
          <div aria-live="polite">
            {status ? (
              <p role="status">{status}</p>
            ) : pair ? (
              <>
                <div className="metrics comparison-output">
                  {[pair.baseline, pair.edited].map((result, i) => (
                    <div key={i}>
                      {i ? 'Your edit' : 'Original'}
                      <b>{result.code ? 'Error ' + result.code : result.value}</b>
                      {result.code ? 'State unchanged' : 'Counter ' + result.count}
                    </div>
                  ))}
                </div>
                {pair.edited.diagnostic && <pre>{pair.edited.diagnostic}</pre>}
                {pair.edited.code ? (
                  <p role="alert">{errors[pair.edited.code]}</p>
                ) : (
                  <p>
                    {pair.baseline.state === pair.edited.state
                      ? 'Both runs produced the same state.'
                      : 'Your edit changed the result.'}
                  </p>
                )}
                <details>
                  <summary>State bytes · 25 bytes each</summary>
                  {['Original', 'Your edit'].map((label, i) => (
                    <p key={label}>
                      {label}
                      <code className="payload">{(i ? pair.edited : pair.baseline).state}</code>
                    </p>
                  ))}
                </details>
              </>
            ) : (
              <p>Run both versions with the same input. Try doubling the input to see the difference.</p>
            )}
          </div>
          <section>
            <h3>Betanet reference</h3>
            {pair && <p className="good">Original matched all eight saved records.</p>}
            <p>
              Only the original is compared with recorded state and reconstructed events. Edited C runs in
              WebAssembly without ThruVM or network access.
            </p>
            <a className="inline-link" href="/replay?step=6">
              Inspect Add(3) in Replay <ArrowRight />
            </a>
          </section>
        </article>
      </div>
    </>
  )
}
