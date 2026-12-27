import { useState, type ReactNode } from 'react'
import { ArrowRight, ArrowUpRight, Check } from 'lucide-react'
import { fmt, rows, type Row } from '../replay/data'
import { CopyButton } from '../replay/ui'
import { Accounts, EventPanel, Instruction, Receipt } from './Examples'
import { init, proofSlot, resources, type Tour } from './advanced'

export function SourceLink({ url, children }: { url: string; children: ReactNode }) {
  return (
    <a
      className="inline-link"
      target="_blank"
      rel="noreferrer"
      href={'https://thru.org/docs/' + url + '/'}
    >
      {children} <ArrowUpRight />
    </a>
  )
}
export function Facts({ items }: { items: [string, ReactNode][] }) {
  return (
    <div className="lab-facts">
      {items.map(([key, v]) => (
        <div key={key}>
          <span>{key}</span>
          <strong>{v}</strong>
        </div>
      ))}
    </div>
  )
}
export function ProofPanel({ index }: { index: number }) {
  return (
    <div className="snapshot lesson-panel">
      <div className="bar">
        <span>Creation proof</span>
        <code>Initialize(9)</code>
      </div>
      <Facts
        items={[
          ['State address', <code className="lab-addr">{init.rw[0]}</code>],
          ['Proof slot', fmt(proofSlot)],
          ['Execution slot', fmt(init.slot)],
        ]}
      />
      <p className="note">
        {
          [
            'Trace asks to create the account at this address. A creation proof shows the address was empty at a particular slot.',
            'The top two bits of this header identify a creation proof. The lower 62 bits give its slot. Trace passes the proof to the account creation syscall.',
            'The proof stays tied to its original slot as the chain advances. Updating the transaction’s start slot leaves those proof bytes unchanged.',
          ][index]
        }
      </p>
      <details open={index === 1}>
        <summary>Proof header · bytes 15–22</summary>
        <code>{init.instructionHex.slice(30, 46).match(/../g)?.join(' ')}</code>
      </details>
    </div>
  )
}
export function ResourcePanel({ r, index }: { r: Row; index?: number }) {
  return (
    <div className="snapshot lesson-panel">
      <div className="bar">
        <span>{r.label}</span>
        <code>Betanet</code>
      </div>
      <table className="usage">
        <caption className="sr-resource">Requested and consumed resources</caption>
        <thead>
          <tr>
            <th>Unit</th>
            <th>Requested</th>
            <th>Used</th>
            <th>Share</th>
          </tr>
        </thead>
        <tbody>
          {resources.map(({ unit, field, requested }, i) => {
            const percent = (r[field] * 100) / requested
            return (
              <tr key={unit} className={index === i ? 'highlight' : ''}>
                <th scope="row">{unit}</th>
                <td>{fmt(requested)}</td>
                <td>{fmt(r[field])}</td>
                <td>
                  {Number(percent.toFixed(2))}%<i style={{ width: percent + '%' }} />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <Facts items={[['Transaction fee', r.fee + ' raw units']]} />
      <p className="note">
        The payer specifies a fee separately. All eight receipts show zero fees even though each used
        compute. Other transactions can carry a fee.
      </p>
    </div>
  )
}
export function TxPanel({ r, index }: { r: Row; index: number }) {
  if (index === 1) return <Accounts r={r} />
  if (index === 2) return <Instruction r={r} />
  if (index === 4) return <EventPanel r={r} />
  return (
    <div className="snapshot lesson-panel">
      <div className="bar">
        <span>{index === 0 ? 'Signed transaction' : 'Execution receipt'}</span>
        <code>{r.label}</code>
      </div>
      {index === 0 ? (
        <>
          <p className="field-label">Signature</p>
          <code className="full-code">
            {r.signature}
            <CopyButton value={r.signature} />
          </code>
          <p className="field-label">Fee payer</p>
          <code className="full-code">
            {r.payer}
            <CopyButton value={r.payer} />
          </code>
        </>
      ) : (
        <>
          <Facts
            items={[
              ['VM error', r.vmError],
              ['Program error', r.userErrorCode],
              ['Execution result', r.executionResult],
              ['Events', r.eventsCount],
              ['Value', r.before?.value + ' → ' + r.after.value],
              ['Counter', r.before?.count + ' → ' + r.after.count],
            ]}
          />
          <p className="note">
            The execution succeeded. The zero result code signals success here. The account holds the new
            value.
          </p>
        </>
      )}
    </div>
  )
}
const tours = {
  proof: {
    title: 'How do you prove an address is empty?',
    intro:
      'A slot marks a step in the chain’s progress. A state root summarizes account data at that slot. A proof supplies a path that lets validators check a claim against that root, even when they keep only part of the data locally.',
    labels: ['Address', 'Header', 'Slots'],
    notes: [
      'An existing account proof can confirm stored data. Initialize needs evidence of absence before it can create anything.',
      'The proof travels inside Trace’s instruction. The header contains the first eight bytes of this proof.',
      'The older the proof, the greater the risk that its root is no longer available for validation.',
    ],
    source: <SourceLink url="sdks/c-reference/state-proofs">C SDK · State proofs</SourceLink>,
  },
  resources: {
    title: 'Limits and actual work',
    intro:
      'A transaction requests separate limits for three resources. The receipt reports what execution actually used. Compare Initialize with an update.',
    labels: resources.map((item) => item.unit),
    notes: resources.map((item) => item.name + ' · ' + item.description),
    source: <SourceLink url="spec/core/transactions">Transaction header</SourceLink>,
  },
  transaction: {
    title: 'Follow Subtract(29)',
    intro:
      'Inspect the signed request in Replay step 4. Its receipt shows what happened when the network ran it.',
    labels: ['Signature', 'Accounts', 'Input', 'Result', 'Event'],
    notes: [
      'The fee payer signs the transaction message with Ed25519. A valid signature authenticates the request. Execution can still fail.',
      'The account list gives each address an index. Trace uses the payer for authorization and the writable state account to save the change.',
      'The instruction tells Trace what to do, where to write and how much to subtract. Select the byte groups to decode them.',
      'ThruVM ran Trace. Subtract reduced the value from 200 to 171. One update moved the counter from 2 to 3.',
      'Compare the emitted event with the saved bytes. Apps can follow the event, while later calls read the account.',
    ],
    source: (
      <SourceLink url="sdks/c-reference/accounts-and-transaction-context">
        C SDK · Transaction context
      </SourceLink>
    ),
  },
}
export function Explore({
  tour,
  r,
  complete,
  finish,
  next,
}: {
  tour: Tour
  r: Row
  complete: boolean
  finish: () => void
  next: ReactNode
}) {
  const { title, intro, labels, notes, source } = tours[tour]
  const [index, select] = useState(0)
  const [seen, visit] = useState([0])
  const [row, setRow] = useState(r)
  function inspect(i: number) {
    select(i)
    if (complete || seen.includes(i)) return
    visit([...seen, i])
    if (seen.length + 1 === labels.length) finish()
  }
  return (
    <>
      <div className="tour-intro">
        <h2>{title}</h2>
        <p>{intro}</p>
        <div className="lab-tabs" role="group" aria-label="Explore fields">
          {labels.map((label, i) => (
            <button
              key={label}
              aria-pressed={index === i}
              aria-label={label + (complete || seen.includes(i) ? ' · Viewed' : '')}
              onClick={() => inspect(i)}
            >
              <Check className={complete || seen.includes(i) ? undefined : 'unseen'} aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>
        <p aria-live="polite">{notes[index]}</p>
        {tour === 'resources' && (
          <label className="lab-select">
            Transaction
            <select value={row.id} onChange={(e) => setRow(rows.find((t) => t.id === e.target.value)!)}>
              {rows.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.id} · {t.label}
                </option>
              ))}
            </select>
          </label>
        )}
        <div className="tour-actions">
          {complete ? (
            next
          ) : (
            <small className="saved">
              Explore all {labels.length} fields to continue · {seen.length} viewed
            </small>
          )}
          {source}
        </div>
      </div>
      <aside>
        <div className="tour-data">
          {tour === 'proof' ? (
            <ProofPanel index={index} />
          ) : tour === 'resources' ? (
            <ResourcePanel r={row} index={index} />
          ) : (
            <TxPanel r={row} index={index} />
          )}
        </div>
        <Receipt r={row} />
        {tour === 'transaction' && (
          <a className="inline-link" href={'/live?signature=' + row.signature}>
            Look up this signature in Live <ArrowRight />
          </a>
        )}
      </aside>
    </>
  )
}
