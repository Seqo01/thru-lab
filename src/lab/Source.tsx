import { useState } from 'react'
import { FileCode2 } from 'lucide-react'
import source from '../replay/engine.c?raw'

const lines = source.trimEnd().split(/\r?\n/)
const token =
  /(\/\*.*?\*\/|"[^"]*"|#include|\b(?:uint\d+_t|size_t|const|static|case|if|else|while|for|return|switch|break|default|TRACE_\w+|UINT\d+_MAX|\d+|trace_\w+)\b)/g
export function paint(line: string) {
  return line.split(token).map((word, i) => {
    if (!(i % 2)) return word
    const tone = word.startsWith('/')
      ? 'comment'
      : /^(TRACE|UINT|\d)/.test(word)
        ? 'constant'
        : /^("|trace_)/.test(word)
          ? 'symbol'
          : 'keyword'
    return (
      <span key={i} className={tone}>
        {word}
      </span>
    )
  })
}
export function Source({ branch }: { branch?: string }) {
  const [full, set] = useState(!branch)
  const start = lines.findIndex((line) => line.trim() === 'case ' + branch + ':')
  const stop = lines.findIndex((line, i) => i > start && line.trim() === 'break;')
  const end = lines.findIndex((line) => line.includes('s->value = next;'))
  return (
    <div className="source-view">
      <div className="bar">
        <code>
          <FileCode2 />
          engine.c
        </code>
        {branch && (
          <button type="button" onClick={() => set(!full)}>
            {full ? 'Show excerpt' : 'Full source'}
          </button>
        )}
      </div>
      <pre tabIndex={0} aria-label="C source code">
        {lines.map((line, i) => {
          const selected = i >= start && i <= stop
          if (!full && !selected && (i < end || i > end + 2)) return null
          return (
            <span className={'c-line' + (branch && selected ? ' chosen' : '')} key={i} data-line={i + 1}>
              {!full && i === end && (
                <span className="gap" aria-hidden="true">
                  ⋯
                </span>
              )}
              {paint(full ? line : line.slice(4))}
              {'\n'}
            </span>
          )
        })}
      </pre>
    </div>
  )
}
