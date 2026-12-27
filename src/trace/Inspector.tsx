import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowUpRight, RefreshCw, Check, Copy, Activity, LoaderCircle } from 'lucide-react'
import { backoff, pollMs } from './readQueue'
import { lookup, recent, timestamp, message, cooldown } from './betanet'
import { debugJson, type Summary, type Detail } from './normalize'

type RecordData = Awaited<ReturnType<typeof lookup>>
type Block = Awaited<ReturnType<typeof timestamp>>
const short = (value: string) => value.slice(0, 9) + '…' + value.slice(-7)
const number = (n: number | bigint) => n.toLocaleString('en-US')
function Row({ title, children }: { title: string; children: ReactNode }) {
  if (children === undefined || children === null) return null
  return (
    <div className="row">
      <dt>{title}</dt>
      <dd>{children}</dd>
    </div>
  )
}
function CopyText({ text }: { text: string }) {
  const [status, setStatus] = useState('')
  useEffect(() => {
    if (status) {
      const id = setTimeout(() => setStatus(''), 1800)
      return () => clearTimeout(id)
    }
  }, [status])
  return (
    <button
      className="copy"
      aria-label="Copy signature"
      title="Copy signature"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text)
          setStatus('Copied')
        } catch {
          setStatus('Select text to copy')
        }
      }}
    >
      {status === 'Copied' ? <Check /> : <Copy />}
      {status}
    </button>
  )
}

function Details({
  tx,
  block,
  blockError,
  retryBlock,
  raw,
}: {
  tx: Detail
  block?: Block
  blockError: string
  retryBlock: () => void
  raw: RecordData['raw']
}) {
  return (
    <article>
      <div className="bar">
        <h2>
          Transaction{' '}
          {tx.status && <span className={tx.status === 'VM success' ? 'good' : 'bad'}>{tx.status}</span>}
        </h2>
        <a
          href={'https://scan.thru.org/tx/' + tx.signature + '?network=betanet'}
          target="_blank"
          rel="noreferrer"
        >
          Thru Scan <ArrowUpRight />
        </a>
      </div>
      <div className="signature">
        <code>{tx.signature}</code>
        <CopyText text={tx.signature} />
      </div>
      <dl className="metrics">
        <Row title="Slot">{tx.slot !== undefined ? number(tx.slot) : undefined}</Row>
        <Row title="CU consumed">{tx.consumed !== undefined ? number(tx.consumed) : undefined}</Row>
        <Row title="CU requested">{tx.requested !== undefined ? number(tx.requested) : undefined}</Row>
        <Row title="Fee · raw units">{tx.fee?.toString()}</Row>
      </dl>
      <p className="explain">
        A slot locates the transaction in chain history. Compute units (CU) measure work. Requested CU set
        a limit. The fee is a separate amount.
      </p>
      <dl>
        {tx.slot !== undefined && !block && (
          <div className="muted" role="status">
            {blockError ? (
              <>
                Block time unavailable. {blockError}
                <button className="copy" onClick={retryBlock}>
                  <RefreshCw /> Retry block time
                </button>
              </>
            ) : (
              'Reading block time…'
            )}
          </div>
        )}
        <Row title="Block time · UTC">{block?.time?.replace('T', ' ').replace('Z', '')}</Row>
        <Row title="VM result">{tx.vmError}</Row>
        <Row title="Exit value">{tx.exit?.toString()}</Row>
        <Row title="User error code">{tx.userError?.toString()}</Row>
      </dl>
      <section>
        <h3>Accounts</h3>
        <dl>
          <Row title="0 · Fee payer">{tx.feePayer}</Row>
          <Row title="1 · Program">
            {tx.program && (
              <>
                {tx.program}
                <span className="program">{tx.programName ?? 'Unknown program'}</span>
              </>
            )}
          </Row>
          {tx.accounts.map(({ index, address, access }) => (
            <Row key={address} title={(index === undefined ? '' : index + ' · ') + access}>
              {address}
            </Row>
          ))}
        </dl>
        <div className="counts">
          {tx.writableCount !== undefined && <span>{number(tx.writableCount)} writable</span>}
          {tx.readonlyCount !== undefined && <span>{number(tx.readonlyCount)} read-only</span>}
        </div>
      </section>
      {tx.instructionSize !== undefined && (
        <section>
          <h3>
            Instruction data <small>{number(tx.instructionSize)} bytes</small>
          </h3>
          {tx.instruction ? (
            <code className="payload">0x{tx.instruction}</code>
          ) : (
            tx.instructionSize > 0 && (
              <p>Unable to extract instruction bytes. Inspect the raw body below.</p>
            )
          )}
        </section>
      )}
      {tx.eventCount !== undefined && (
        <section>
          <h3>
            Events <small>{tx.eventCount}</small>
          </h3>
          {tx.events?.map((event, i) => (
            <details key={event.id || i}>
              <summary>
                Event {i + 1} · Call {event.call} · Program {event.index}
              </summary>
              <dl>
                <Row title="ID">{event.id}</Row>
                <Row title="Program">{event.program}</Row>
                <Row title="Payload">{'0x' + event.payload}</Row>
              </dl>
            </details>
          ))}
          {!!tx.eventCount && !tx.events?.length && (
            <p>The RPC returned a count without event payloads.</p>
          )}
        </section>
      )}
      <details className="raw">
        <summary>Raw RPC responses</summary>
        <p>SDK protobuf objects. Integers of type bigint use decimal strings. Bytes use hex.</p>
        <pre>{debugJson({ transaction: raw, block: block?.raw })}</pre>
      </details>
    </article>
  )
}

export default function Inspector() {
  const [updated, setUpdated] = useState('')
  const [items, setItems] = useState<Summary[]>([])
  const [pending, setPending] = useState(false)
  const [reading, setReading] = useState(false)
  const [listError, setListError] = useState('')
  const [error, setError] = useState('')
  const [selected, setSelected] = useState('')
  const [record, setRecord] = useState<RecordData>()
  const [block, setBlock] = useState<Block>()
  const [blockError, setBlockError] = useState('')
  const selection = useRef<AbortController | null>(null)
  const activity = useRef<AbortController | null>(null)

  const timer = useRef<number | undefined>(undefined)
  const failures = useRef(0)
  const due = useRef(0)
  function schedule(ms: number) {
    window.clearTimeout(timer.current)
    due.current = Date.now() + ms
    if (!document.hidden)
      timer.current = window.setTimeout(() => void refresh(), Math.min(2147483647, ms))
  }
  async function readTime(slot: bigint | undefined) {
    const signal = selection.current?.signal
    if (!signal || slot === undefined) return
    setBlockError('')
    try {
      const b = await timestamp(slot, signal)
      if (!signal.aborted) setBlock(b)
    } catch (err) {
      if (!signal.aborted) setBlockError(message(err))
    }
  }

  async function inspect(signature: string) {
    selection.current?.abort()
    const request = new AbortController()
    selection.current = request
    const { signal } = request
    setSelected(signature)

    setReading(true)
    setRecord(undefined)
    setBlock(undefined)
    setBlockError('')
    setError('')
    try {
      const data = await lookup(signature, signal)
      if (signal.aborted) return
      setRecord(data)
      setReading(false)
      if (!document.hidden) void readTime(data.detail.slot)
      else setBlockError('Reading paused while hidden.')
    } catch (err) {
      if (!signal.aborted) {
        setReading(false)
        setError(message(err))
      }
    }
  }
  async function refresh() {
    if (document.hidden || activity.current) return
    if (cooldown()) {
      schedule(Math.max(cooldown(), due.current - Date.now()))
      setListError('Public requests are paused. Activity will refresh automatically.')
      return
    }
    window.clearTimeout(timer.current)
    const request = new AbortController()
    activity.current = request
    setPending(true)
    setListError('')
    try {
      const { rows, at } = await recent(request.signal)
      if (request.signal.aborted) return
      failures.current = 0
      setItems(rows)
      setUpdated(new Date(at).toLocaleTimeString('en-GB', { timeZone: 'UTC' }))
      if (!rows.length) setListError('No recent transactions returned.')
      if (rows.length && !selection.current) void inspect(rows[0].signature)
    } catch (err) {
      if (!request.signal.aborted) {
        failures.current++
        setListError(message(err) + ' Activity will retry automatically.')
      }
    } finally {
      if (!request.signal.aborted) {
        activity.current = null
        setPending(false)
        schedule(Math.max(cooldown(), failures.current ? backoff(failures.current) : pollMs))
      }
    }
  }
  useEffect(() => {
    let linked = new URLSearchParams(location.search).get('signature')?.trim()
    function visibility() {
      window.clearTimeout(timer.current)
      if (document.hidden) {
        activity.current?.abort()
        activity.current = null
        setPending(false)
        return
      }
      if (linked) {
        void inspect(linked)
        linked = undefined
      }
      const delay = due.current - Date.now()
      if (delay > 0) schedule(delay)
      else void refresh()
    }
    document.addEventListener('visibilitychange', visibility)
    visibility()
    return () => {
      document.removeEventListener('visibilitychange', visibility)
      window.clearTimeout(timer.current)
      activity.current?.abort()
      selection.current?.abort()
    }
  }, [])

  return (
    <main className="page live">
      <div className="wrap">
        <h1>Live activity</h1>
        <p>
          Thru Betanet · Checks every 30 seconds while visible, less often when busy
          {updated && ' · Last read ' + updated + ' UTC'}
        </p>
        <div className="layout">
          <aside>
            <div className="bar">
              <h2>
                <Activity />
                Recent activity
              </h2>
              <button
                aria-label="Refresh activity"
                title="Refresh activity"
                disabled={pending}
                onClick={() => void refresh()}
              >
                <RefreshCw className={pending ? 'spin' : ''} />
              </button>
            </div>
            {listError && <p role="alert">{listError}</p>}
            {pending && !items.length && <p role="status">Reading Betanet…</p>}
            <div className="items">
              {items.map((row) => (
                <button
                  className="item"
                  aria-current={row.signature === selected}
                  key={row.signature}
                  onClick={() => {
                    history.replaceState(null, '', '/live?signature=' + encodeURIComponent(row.signature))
                    void inspect(row.signature)
                  }}
                >
                  <code>{short(row.signature)}</code>{' '}
                  {row.status && (
                    <small className={row.status === 'VM success' ? 'good' : 'bad'}>{row.status}</small>
                  )}
                  {row.slot !== undefined && (
                    <small>
                      Slot {number(row.slot)}
                      {row.programName ? ' · ' + row.programName : ''}
                    </small>
                  )}
                </button>
              ))}
            </div>
          </aside>
          <div className="inspect">
            {error ? (
              <div>
                <p role="alert">{error}</p>
                <button className="copy" onClick={() => void inspect(selected)}>
                  <RefreshCw />
                  Retry lookup
                </button>
              </div>
            ) : record ? (
              <Details
                key={record.detail.signature}
                tx={record.detail}
                raw={record.raw}
                block={block}
                blockError={blockError}
                retryBlock={() => void readTime(record.detail.slot)}
              />
            ) : (
              <p role="status">
                {reading || pending ? (
                  <>
                    <LoaderCircle className="spin" />{' '}
                    {reading ? 'Fetching transaction…' : 'Loading activity…'}
                  </>
                ) : (
                  'Select a transaction or open Search to enter a signature.'
                )}
              </p>
            )}
          </div>
        </div>
        <footer>Independent, read-only Betanet inspector. No wallet required.</footer>
      </div>
    </main>
  )
}
