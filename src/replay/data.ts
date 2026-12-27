import records from './records.json'
import wasmUrl from './trace.wasm?url'
import { engine, compare } from './engine'
export const rows = records
export type Row = (typeof records)[number]
export type Match = ReturnType<typeof compare>
export const fmt = (n: number | string | bigint) => BigInt(n).toLocaleString('en-US')
export const short = (s: string, size = 8) => s.slice(0, size) + '…' + s.slice(-size + 2)
export const scan = (sig: string) => 'https://scan.thru.org/tx/' + sig + '?network=betanet'
export const ready = fetch(wasmUrl, { credentials: 'omit' })
  .then((r) => {
    if (!r.ok) throw Error('Engine unavailable')
    return r.arrayBuffer()
  })
  .then(async (bytes) => {
    const run = engine(await WebAssembly.compile(bytes))
    const matches = rows.map((row, i) => compare(row, run, rows[i - 1]?.afterHex ?? null))
    return { run, matches }
  })
export type Runtime = Awaited<typeof ready>
