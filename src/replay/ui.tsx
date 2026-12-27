import { useEffect, useState, type ReactNode } from 'react'
import { Copy, Check, ArrowUpRight } from 'lucide-react'
import { scan } from './data'
export function Icon({
  title,
  onClick,
  children,
  disabled,
  active,
}: {
  title: string
  onClick: () => void
  children: ReactNode
  disabled?: boolean
  active?: boolean
}) {
  return (
    <button
      type="button"
      className="icon"
      aria-label={title}
      title={title}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  )
}
export function CopyButton({ value }: { value: string }) {
  const [state, set] = useState('')
  useEffect(() => {
    if (!state) return
    const id = setTimeout(() => set(''), 1700)
    return () => clearTimeout(id)
  }, [state])
  return (
    <button
      className="copy"
      title={state || 'Copy ' + value}
      aria-label={state || 'Copy ' + value}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value)
          set('Copied')
        } catch {
          set('Copy unavailable')
        }
      }}
    >
      {state === 'Copied' ? <Check className="good" /> : state || <Copy />}
    </button>
  )
}
export function Scan({ sig }: { sig: string }) {
  return (
    <a className="scan" href={scan(sig)} target="_blank" rel="noreferrer">
      Thru Scan <ArrowUpRight />
    </a>
  )
}
