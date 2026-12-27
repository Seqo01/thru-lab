import { useRef, useState, useEffect } from 'react'
import { Search, ArrowUpRight, CornerDownLeft, X } from 'lucide-react'
import { rows, short, fmt } from './data'
import { Icon } from './ui'
import { route } from '../lab/routes'
export default function Header() {
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [query, change] = useState('')
  const [index, choose] = useState(0)
  const term = query.trim()
  const results = rows.filter(
    (row) =>
      row.signature.startsWith(term) ||
      row.label.toLowerCase().includes(term.toLowerCase()) ||
      row.slot === term.replaceAll(',', ''),
  )
  const exact = /^ts[A-Za-z0-9_-]{88}$/.test(term)
  function open() {
    change('')
    choose(0)
    dialog.current?.showModal()
    input.current?.focus()
  }
  function visit(signature: string) {
    const recorded = rows.some((r) => r.signature === signature)
    location.assign((recorded ? '/replay' : '/live') + '?signature=' + encodeURIComponent(signature))
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        document.querySelector('dialog[open]') ||
        /INPUT|SELECT|TEXTAREA/.test((e.target as Element).tagName)
      )
        return
      if (e.key === '/' || ((e.metaKey || e.ctrlKey) && e.key === 'k')) {
        e.preventDefault()
        open()
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  return (
    <>
      <header className="mast">
        <div className="wrap">
          <a className="brand" href="/">
            <img src="/mark.svg" alt="" />
            Thru Lab
          </a>
          <nav aria-label="Main">
            {['Learn', 'Playground', 'Challenges', 'Live'].map((name) => (
              <a
                key={name}
                href={'/' + name.toLowerCase()}
                aria-current={route === name.toLowerCase() ? 'page' : undefined}
              >
                {name}
              </a>
            ))}
          </nav>
          <button className="lookup" onClick={open} aria-label="Search transactions">
            <Search />
            <span>Search</span>
            <kbd>/</kbd>
          </button>
          <a className="docs-link" target="_blank" rel="noreferrer" href="https://thru.org/docs/">
            Docs <ArrowUpRight />
          </a>
        </div>
      </header>
      <dialog
        ref={dialog}
        className="palette"
        aria-label="Search transactions"
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current?.close()
        }}
      >
        <div>
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault()
              if (exact) visit(term)
              else if (results[index]) visit(results[index].signature)
            }}
          >
            <Search />
            <input
              ref={input}
              value={query}
              onChange={(e) => {
                change(e.target.value)
                choose(0)
              }}
              autoComplete="off"
              spellCheck={false}
              onKeyDown={(e) => {
                if (results.length && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
                  e.preventDefault()
                  const i = (index + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length
                  choose(i)
                  document.getElementById('result' + i)?.scrollIntoView({ block: 'nearest' })
                }
              }}
              maxLength={128}
              placeholder="Search by signature, operation or slot"
              aria-label="Transaction signature, operation or slot"
            />
            <Icon title="Close search" onClick={() => dialog.current?.close()}>
              <X />
            </Icon>
          </form>
          {results.length > 0 ? (
            <>
              <h3>Recorded transactions</h3>
              <div className="results">
                {results.map((r, i) => (
                  <button
                    id={'result' + i}
                    key={r.id}
                    aria-current={index === i}
                    onMouseMove={() => choose(i)}
                    onClick={() => visit(r.signature)}
                  >
                    <span>0{r.id}</span>
                    {r.label}
                    <code>{short(r.signature, 7)}</code>
                    <small>Slot {fmt(r.slot)}</small>
                    <CornerDownLeft />
                  </button>
                ))}
              </div>
            </>
          ) : exact ? (
            <button className="remote" onClick={() => visit(term)}>
              Look up on Betanet <ArrowUpRight />
            </button>
          ) : (
            <p>
              No recorded match. Paste a full Betanet signature starting with ts to search the network.
            </p>
          )}
        </div>
      </dialog>
    </>
  )
}
