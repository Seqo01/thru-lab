export function Sketch({ part }: { part: number }) {
  return (
    <svg
      viewBox="0 0 104 88"
      aria-hidden="true"
      className="sketch"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.35"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {part === 0 ? (
        <g>
          {[26, 13, 0].map((y) => (
            <g key={y} transform={`translate(0 ${y})`}>
              <path fill="#17181b" d="M18 31 51 14 84 31V36L51 53 18 36Z" />
              <path d="M18 31 51 48 84 31M51 48V53" />
            </g>
          ))}
          <path d="m39 31 12-6 12 6-12 6z" fill="#ff5246" stroke="#ff5246" />
        </g>
      ) : part === 1 ? (
        <g>
          <path d="M21 20h65v49H21zM21 31h65" fill="#17181b" />
          <path d="M28 25.5h1m5 0h1m5 0h1" />
          <path d="m45 43-9 7 9 7m17-14 9 7-9 7m-5-18-8 22" stroke="#ff6052" strokeWidth="2" />
        </g>
      ) : (
        <g>
          <path d="m21 36 30-16 30 16v30L51 82 21 66Z" transform="translate(0 -6)" fill="#17181b" />
          <path d="M51 14v31m0 0-30 15m30-15 30 15" strokeDasharray="2 4" />
          <path d="m21 30 30 16 30-16M51 46v30" />
          <path d="M41 27q8-7 17-4t-3 7l-2 1m-5 3h1.5" stroke="#ff6052" strokeWidth="2.6" />
        </g>
      )}
    </svg>
  )
}
