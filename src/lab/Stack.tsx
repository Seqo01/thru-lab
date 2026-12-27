import { useState } from 'react'
import { X } from 'lucide-react'

const layers = [
  ['Program', 'The rules live here. Our C program tells Thru how to update a number.'],
  ['ThruVM', 'Thru runs the program’s RISC-V instructions here when it processes a transaction.'],
  ['Account', 'The program saves its result here. The next transaction can read that value.'],
]
const range = (n: number) => Array.from({ length: n }, (_, i) => i)
function Plate({ id }: { id: number }) {
  const red = id === 1
  const base = id === 2
  return (
    <g transform={`translate(274 ${128 + id * 112})`}>
      <g fill="none" transform="matrix(1 .49 -1 .49 0 0)">
        <use href="#tile" fill="#000" opacity=".78" transform="translate(18 18)" filter="url(#blur)" />
        {red && <use href="#tile" fill="#ff210a" opacity=".55" filter="url(#blur)" />}
        {range(base ? 10 : 6)
          .reverse()
          .map((i) => (
            <use
              key={i}
              href="#tile"
              transform={`translate(${i * 2 + 2} ${i * 2 + 2})`}
              fill={red ? 'url(#rubyEdge)' : 'url(#edge)'}
              stroke={red ? '#ff6a5138' : '#eef0ff14'}
            />
          ))}
        <use
          href="#tile"
          fill={red ? 'url(#ruby)' : 'url(#slate)'}
          stroke={red ? '#ff9988' : 'url(#rim)'}
          strokeWidth="1.5"
        />
        <rect
          x="-98"
          y="-98"
          width="196"
          height="196"
          rx="10"
          stroke={red ? '#ffb19d' : '#ccd3df'}
          opacity=".38"
          strokeWidth=".8"
        />
        <use href="#tile" fill="url(#pores)" opacity={base ? 0.65 : 0.4} />
        {range(4).map((i) => (
          <use
            href="#pins"
            key={i}
            transform={`rotate(${i * 90})`}
            color={red ? '#ffb6a2' : '#bfc4d3'}
            opacity={red ? 0.86 : 0.65}
          />
        ))}
        <rect
          x="-54"
          y="-54"
          width="108"
          height="108"
          rx="8"
          stroke={red ? '#ffae98' : '#84868f'}
          fill={red ? '#a50803' : '#1c1e23'}
        />
        <rect
          x="-50"
          y="-50"
          width="100"
          height="100"
          rx="6"
          stroke={red ? '#ffc3b4' : '#777a81'}
          fill={red ? 'url(#cell)' : 'url(#die)'}
        />
        {base && <rect x="-46" y="-46" width="92" height="92" fill="url(#bank)" />}
        {!base && !red && (
          <path
            d="M-20-17 -37 0 -20 17M20-17 37 0 20 17M8-26 -8 26"
            stroke="#fff"
            strokeWidth="6.5"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}
      </g>
    </g>
  )
}

function Artwork() {
  return (
    <defs>
      <g id="pins" stroke="currentColor" fill="none">
        <circle cx="87" cy="87" r="4.4" fill="#0b0d0f" />
        <circle cx="87" cy="87" r="1.8" fill="currentColor" stroke="none" />
        {range(27).map((k) => (
          <path key={k} d={`M${k * 5.5 - 71.5} 93v${k % 4 === 1 ? -7 : -3}`} strokeWidth="1.2" />
        ))}
        {range(11).map((k) => {
          const x = k * 7 - 35,
            y = 59 + (k % 3) * 5
          const end = x + Math.sign(x) * ((k % 4) + 1) * 4
          return (
            <g key={k} opacity=".75">
              <path
                d={`M${x} 48 V${y} L${end} ${y + Math.abs(end - x)} V83`}
                strokeWidth={k % 4 === 0 ? 1.4 : 0.68}
              />
              <circle cx={end} cy="83" r="1.4" fill="currentColor" stroke="none" />
            </g>
          )
        })}
        <path d="M56 47h15l9 9v14M50 54l22 22M54 71h6l8 8" strokeWidth=".85" opacity=".65" />
      </g>
      <rect id="tile" x="-103" y="-103" width="206" height="206" rx="13" />
      <linearGradient id="slate" x2="1" y2="1">
        <stop stopColor="#555961" />
        <stop offset=".45" stopColor="#292c32" />
        <stop offset=".81" stopColor="#17191e" />
        <stop offset="1" stopColor="#393a3f" />
      </linearGradient>
      <linearGradient id="die" x2=".8" y2="1">
        <stop stopColor="#44474d" />
        <stop offset=".8" stopColor="#121418" />
      </linearGradient>
      <linearGradient id="ruby" x2=".93" y2="1">
        <stop stopColor="#730502" />
        <stop offset=".47" stopColor="#d71508" />
        <stop offset=".77" stopColor="#ff4025" />
        <stop offset="1" stopColor="#e81805" />
      </linearGradient>
      <linearGradient id="edge" x1="0" y1="1" x2="1" y2="0">
        <stop stopColor="#54565c" />
        <stop offset=".12" stopColor="#141519" />
        <stop offset=".46" stopColor="#36383d" />
        <stop offset=".5" stopColor="#7c7d80" />
        <stop offset=".55" stopColor="#24262c" />
        <stop offset=".95" stopColor="#0e1014" />
        <stop offset="1" stopColor="#73757b" />
      </linearGradient>
      <linearGradient id="rubyEdge" x1="0" y1="1" x2="1" y2="0">
        <stop stopColor="#ff9885" />
        <stop offset=".08" stopColor="#cc1303" />
        <stop offset=".42" stopColor="#fe2f16" />
        <stop offset=".5" stopColor="#ffab8f" />
        <stop offset=".56" stopColor="#f03013" />
        <stop offset=".9" stopColor="#b20e05" />
        <stop offset="1" stopColor="#ff735b" />
      </linearGradient>
      <linearGradient id="rim" x2=".85" y2="1">
        <stop stopColor="#73747d" />
        <stop offset=".36" stopColor="#ededf0" />
        <stop offset=".6" stopColor="#686970" />
        <stop offset="1" stopColor="#dbdde1" />
      </linearGradient>
      <pattern id="pores" width="4" height="4" patternUnits="userSpaceOnUse">
        <circle cx="2" cy="2" fill="#d1d1d9" r=".55" />
      </pattern>
      <pattern id="bank" width="23" height="23" patternUnits="userSpaceOnUse">
        <rect x="2" y="2" width="19" height="19" rx="2" stroke="#9b9ca1" fill="#393c44" />
      </pattern>
      <pattern id="cell" width="6" height="6" patternUnits="userSpaceOnUse">
        <rect x="0" y="0" width="4.8" height="4.8" fill="#ff472e" />
      </pattern>
      <filter id="blur" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="14" />
      </filter>
      <pattern id="lines" width="80" height="39.2" patternUnits="userSpaceOnUse">
        <path d="M0 0 80 39.2M0 39.2 80 0" fill="none" stroke="#777984" strokeWidth=".6" />
      </pattern>
      <radialGradient id="fade">
        <stop stopColor="white" />
        <stop offset=".65" stopColor="#999" />
        <stop offset="1" />
      </radialGradient>
      <mask id="gridFade">
        <rect width="640" height="496" fill="url(#fade)" />
      </mask>
    </defs>
  )
}

export default function Stack() {
  const [active, set] = useState(-1)
  const [hover, highlight] = useState(-1)
  const select = (i: number) => set(active === i ? -1 : i)
  return (
    <div
      className="stack"
      onMouseLeave={() => highlight(-1)}
      onKeyDown={(e) => {
        if (e.key === 'Escape') set(-1)
      }}
    >
      <svg viewBox="0 0 640 496" aria-hidden="true" className="drawing">
        <Artwork />
        <rect width="640" height="496" fill="url(#lines)" mask="url(#gridFade)" opacity=".5" />
        <g stroke="#84858b" strokeWidth=".9" fill="none">
          {[
            [80, 78],
            [480, 78],
            [80, 392],
            [480, 392],
            [280, 470],
            [40, 235],
            [560, 314],
          ].map(([x, y]) => (
            <path key={x + '-' + y} d={`M${x - 4} ${y}h8m-4 -4v8`} />
          ))}
        </g>
        <path
          d="M100 100V396M448 100V396M274 18V466"
          stroke="#a3a3aa"
          opacity=".44"
          strokeDasharray="3 5"
        />
        {[2, 1, 0].map((i) => (
          <g
            key={i}
            className={'wafer ' + ((hover === -1 ? active : hover) === i ? 'lit' : '')}
            onClick={() => select(i)}
            onMouseEnter={() => highlight(i)}
            onMouseLeave={() => highlight(-1)}
          >
            <Plate id={i} />
          </g>
        ))}
        {[0, 1, 2].map((i) => (
          <g key={i} pointerEvents="none" transform={`translate(0 ${i * 112})`}>
            <path
              d="M418 143h49l25 -25h28"
              fill="none"
              stroke={i === 1 ? '#ff6251' : '#919298'}
              strokeWidth="1"
            />
            <circle
              cx="418"
              cy="143"
              r="4"
              fill="#fafafa"
              stroke={i === 1 ? '#ff4b33' : '#33343a'}
              strokeWidth="1.8"
            />
          </g>
        ))}
      </svg>
      {layers.map(([name], i) => (
        <button
          key={name}
          className="stack-label"
          style={{ top: (118 + i * 112) / 4.96 + '%' }}
          aria-pressed={active === i}
          onMouseEnter={() => highlight(i)}
          onMouseLeave={() => highlight(-1)}
          onClick={() => select(i)}
        >
          {name}
        </button>
      ))}
      {active >= 0 && (
        <div className="definition" role="status">
          <button aria-label="Close definition" onClick={() => set(-1)}>
            <X />
          </button>
          <b>{layers[active][0]}</b>
          {layers[active][1]}
        </div>
      )}
    </div>
  )
}
