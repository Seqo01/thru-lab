import { useEffect, useState, useRef } from 'react'
import { ArrowLeft, ArrowRight, Check } from 'lucide-react'
import { fmt, short } from '../replay/data'
import { CopyButton, Scan } from '../replay/ui'
import { failure as f, init, proofSlot, successAge, caseKey } from './advanced'
import { read, save } from './storage'
import { Facts, SourceLink } from './Explore'
import { Receipt } from './Examples'

const pages = [
  [
    'Inspect the failed call',
    'Trace was asked to create a state account with value 9. The signature verified and the instruction matched the ABI. The target account was absent both before and after this attempt.',
  ],
  [
    'Read the application error',
    'ThruVM reported a revert. Trace returned its own code 15 when the account creation call returned a nonzero result. The program stopped before writing state or emitting an event.',
  ],
  [
    'Separate the two clocks',
    'The CLI picked a recent start slot, but the instruction already contained a proof fetched much earlier. Compare the age of each at execution.',
  ],
  [
    'Which explanation fits best?',
    'The program reached account creation. Authorization, writable access and the expected account address had already passed their checks. We have no VM trace of the underlying error.',
  ],
  [
    'Compare the successful call',
    'The same payer and program later initialized the same address with a fresh proof. This supports the stale proof hypothesis. The comparison alone cannot establish the exact failure.',
  ],
  [
    'Prevent a repeat',
    'Check the proof at the last practical moment. A delayed submission can leave old bytes inside an otherwise recent transaction.',
  ],
]
const hypotheses = [
  [
    'The payer lacked permission',
    'Trace had already checked the payer and address before calling account creation.',
  ],
  [
    'The embedded proof was likely too old',
    'The proof predates the oldest returned root by ' +
      fmt(f.firstRoot - f.proof) +
      ' slots. The replay range is evidence only. The validator’s exact acceptance window and syscall error remain unknown.',
  ],
  [
    'The transaction had expired',
    'Only ' +
      (f.slot - f.start) +
      ' slots elapsed after the start, within the ' +
      f.expiry +
      '-slot expiry.',
  ],
]
const checks = [
  'Fetch a new creation proof just before building the instruction.',
  'Match its embedded slot to the returned slot and check its age against the latest slot.',
  'If delayed, rebuild with fresh bytes. Extending expiry cannot refresh a proof.',
  'Check the previous signature and account state before considering another attempt.',
]
export function CaseStudy() {
  const [i, go] = useState(0)
  const [answer, set] = useState(-1)
  const [clock, proof] = useState(false)
  const [compared, compare] = useState(false)
  const [seen, view] = useState<number[]>([])
  const [done, finish] = useState(() => read(caseKey))
  const [failed, warn] = useState(false)
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    title.current?.focus()
  }, [i])
  const ready = [true, true, compared, answer === 1, true, seen.length === checks.length][i]
  const age = f.slot - f.proof
  return (
    <main className="wrap lesson case">
      <div className="trail">
        <a href="/learn">
          <ArrowLeft /> Learning path
        </a>
        <span>/</span>Bonus case study {done && <Check className="good" />}
      </div>
      <h1>When Transactions Fail</h1>
      <div className="case-progress" aria-label={'Step ' + (i + 1) + ' of ' + pages.length}>
        {pages.map(([name], j) => (
          <i key={name} className={j <= i ? 'visited' : ''} />
        ))}
      </div>
      <div className="desk">
        <div className="case-copy">
          <div className="micro">
            Investigation · {i + 1} / {pages.length}
          </div>
          <h2 tabIndex={-1} ref={title}>
            {pages[i][0]}
          </h2>
          <p>{pages[i][1]}</p>
          {i === 0 && (
            <p className="note">
              This failed attempt is separate from the eight successful transactions in Replay. Inspect
              the receipt, then follow the error.
            </p>
          )}
          {i === 1 && (
            <p className="note">
              The revert replaced the original syscall code. Neither the VM status nor the signed
              execution result tells us why creation failed.
            </p>
          )}
          {i === 2 && (
            <p className="note">
              Switch from transaction to proof. The proof was already {f.start - f.proof} slots old at the
              start.
            </p>
          )}
          {i === 3 && (
            <>
              <div className="options">
                {hypotheses.map(([option], j) => (
                  <button key={option} aria-pressed={answer === j} onClick={() => set(j)}>
                    <span>{'ABC'[j]}</span>
                    {option}
                  </button>
                ))}
              </div>
              <p aria-live="polite">{hypotheses[answer]?.[1]}</p>
            </>
          )}
          {i === 4 && (
            <p className="note">
              The successful event reports value {init.event.value} and counter {init.event.count}. The
              account holds those values after initialization.
            </p>
          )}
          {i === 5 && (
            <div className="case-checks">
              {checks.map((label, j) => (
                <label key={label}>
                  <input
                    type="checkbox"
                    checked={seen.includes(j)}
                    onChange={(e) => view(e.target.checked ? [...seen, j] : seen.filter((v) => v !== j))}
                  />
                  {label}
                </label>
              ))}
            </div>
          )}
          <div className="case-nav">
            <div className="actions">
              {i > 0 && (
                <button className="action" onClick={() => go(i - 1)}>
                  <ArrowLeft /> Back
                </button>
              )}
              {i < 5 ? (
                <button className="action primary" disabled={!ready} onClick={() => go(i + 1)}>
                  Continue <ArrowRight />
                </button>
              ) : done ? (
                <a className="action primary" href="/learn">
                  Learning path <ArrowRight />
                </a>
              ) : (
                <button
                  className="action primary"
                  disabled={!ready}
                  onClick={() => {
                    warn(!save(caseKey))
                    finish(true)
                  }}
                >
                  Finish case <Check />
                </button>
              )}
            </div>
            {i === 5 && done && (
              <small role="status">
                {failed ? 'Case complete. Storage unavailable.' : 'Case complete · Saved on this device'}
              </small>
            )}
          </div>
        </div>
        <aside>
          <div className="case-data">
            <div className="snapshot lesson-panel">
              <div className="bar">
                <span>
                  {i < 4
                    ? 'Failed · Initialize(9)'
                    : i === 4
                      ? 'Initialize(9) · Betanet'
                      : 'Before submission'}
                </span>
                {i < 4 && <Scan sig={f.signature} />}
              </div>
              {i === 0 && (
                <>
                  <code className="full-code">
                    {f.signature}
                    <CopyButton value={f.signature} />
                  </code>
                  <Facts
                    items={[
                      ['Execution slot', fmt(f.slot)],
                      ['State account', short(init.rw[0])],
                      ['Consumed', fmt(f.cu) + ' CU · ' + f.mu + ' MU · ' + f.su + ' SU'],
                      ['Fee', f.fee + ' raw units'],
                      ['Events', f.events],
                    ]}
                  />
                  <details>
                    <summary>Inspect transaction accounts</summary>
                    {[init.payer, init.program, init.rw[0]].map((address, j) => (
                      <code key={address}>
                        {j} · {address}
                      </code>
                    ))}
                  </details>
                </>
              )}
              {i === 1 && (
                <>
                  <Facts
                    items={[
                      ['VM status', f.vm + ' · VM_REVERT'],
                      ['User error', f.code + ' · 0xF'],
                      ['Execution result (i64)', f.result],
                    ]}
                  />
                  <pre className="case-code">
                    <code>
                      {
                        'tsys_account_create(…)\n  ↓ nonzero return\nTRACE_CREATE_FAILED\n  ↓ tsdk_revert(15)'
                      }
                    </code>
                  </pre>
                  <p className="note">Trace control flow · Reconstructed from C source</p>
                </>
              )}
              {i === 2 && (
                <>
                  <div className="lab-tabs">
                    {['Transaction', 'Proof'].map((label, j) => (
                      <button
                        key={label}
                        aria-pressed={clock === !!j}
                        onClick={() => {
                          proof(!!j)
                          if (j === 1) compare(true)
                        }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div aria-live="polite">
                    <Facts
                      items={[
                        [clock ? 'Proof slot' : 'Start slot', fmt(clock ? f.proof : f.start)],
                        ['Execution slot', fmt(f.slot)],
                        ['Age', (clock ? age : f.slot - f.start) + ' slots'],
                      ]}
                    />
                    <p className="note">
                      {clock
                        ? 'The proof refers to an earlier state root. Its slot is encoded in the instruction.'
                        : 'The transaction has an expiry of ' + f.expiry + ' slots from its start.'}
                    </p>
                  </div>
                </>
              )}
              {i === 3 && (
                <>
                  <Facts
                    items={[
                      ['Proof slot', fmt(f.proof)],
                      ['First returned root', fmt(f.firstRoot)],
                      ['Last returned root', fmt(f.slot)],
                    ]}
                  />
                  <p className="note">
                    GetStateRoots returned {f.slot - f.firstRoot + 1} historical roots for replay at this
                    slot. The proof slot lies outside this range.
                  </p>
                </>
              )}
              {i === 4 && (
                <table className="usage">
                  <thead>
                    <tr>
                      <th>Record</th>
                      <th>Failed</th>
                      <th>Successful</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      ['Proof', fmt(f.proof), fmt(proofSlot)],
                      ['Execution', fmt(f.slot), fmt(init.slot)],
                      ['Age', age + ' slots', successAge + ' slots'],
                      ['CU', fmt(f.cu), fmt(init.consumedComputeUnits)],
                      ['Events', f.events, init.eventsCount],
                      ['Account', 'Absent', 'Created'],
                    ].map(([k, a, b]) => (
                      <tr key={k} className={k === 'Age' ? 'highlight' : ''}>
                        <th scope="row">{k}</th>
                        <td>{a}</td>
                        <td>{b}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {i === 5 && (
                <>
                  <p>Trace’s local check accepts proof ages from 0 through 32 slots.</p>
                  <p className="note">
                    This is a conservative client rule. It cannot guarantee acceptance and does not
                    establish a network limit.
                  </p>
                  <a className="inline-link" href="/learn/state-proofs?part=proof-window">
                    Try the proof simulation <ArrowRight />
                  </a>
                </>
              )}
            </div>
            {i === 4 && <Receipt r={init} />}
          </div>
        </aside>
      </div>
      <div className="catalog-foot">
        <SourceLink url="sdks/c-reference/state-proofs">C SDK · State proofs</SourceLink>
        <SourceLink url="api-ref/grpc/services/query-service">QueryService · State roots</SourceLink>
      </div>
    </main>
  )
}
