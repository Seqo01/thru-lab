import { boundedModule } from './limits.mjs'
import { engine, compare, decode, fromHex, hex, max } from './engine.mjs'

function requireCheck(ok, what) {
  if (!ok) throw Error('Check failed · ' + what)
}

function instanceRunner(module) {
  const { memory, trace_step: step } = new WebAssembly.Instance(module).exports
  requireCheck(step.length === 4 && memory.buffer.byteLength === 65536, 'ABI')
  // WCC's stack starts at 8192 and grows down. No data or heap segments are allowed.
  const ptr = 32768
  const region = new Uint8Array(memory.buffer, ptr - 1, 27)
  const buffer = region.subarray(1, 26)
  const run = (state, tag, n, size = 25) => {
    requireCheck(state.length === 25 && n >= 0n && n <= max, 'input')
    region.fill(0xa5)
    buffer.set(state)
    const code = step(ptr, size, tag, n)
    requireCheck(region[0] === 0xa5 && region[26] === 0xa5, 'buffer boundary')
    requireCheck(Number.isInteger(code) && code >= 0 && code <= 9, 'status')
    const out = buffer.slice()
    if (code) requireCheck(hex(state) === hex(out), 'error changed state')
    return { code, state: out, ...decode(out) }
  }
  return { run, memory }
}

// Independent little-endian model. Exercise the same 220 calls as program/tests/wasm.mjs.
function encode(initial, value, count) {
  const state = new Uint8Array(25),
    v = new DataView(state.buffer)
  state[0] = 1
  for (const [i, x] of [initial, value, count].entries()) v.setBigUint64(1 + 8 * i, x, true)
  return state
}
function verifyOriginal(run, ref, records) {
  let calls = 0
  function check(state, op, n, code, expected = state) {
    const actual = run(state, op, n),
      baseline = ref(state, op, n)
    requireCheck(
      actual.code === code &&
        baseline.code === code &&
        hex(actual.state) === hex(expected) &&
        hex(baseline.state) === hex(expected),
      'transition ' + (calls + 1) + ' · op ' + op,
    )
    calls++
    return actual.state
  }
  for (const initial of [0n, 7n, 1n << 63n, max]) {
    const empty = new Uint8Array(25)
    check(empty, 2, 1n, 2)
    const state = encode(initial, initial, 0n)
    check(empty, 1, initial, 0, state)
    check(state, 1, initial, 5)
    check(state, 0, 0n, 1)
    check(state, 258, 1n, 1)
    check(state, 5, 1n, 7)
    let before = state,
      value = initial,
      count = 0n
    for (const n of [0n, 1n, 2n, 123456789n, max / 2n, max]) {
      for (const op of [2, 3, 4, 5, 3, 2, 4, 5]) {
        const next = [value + n, value - n, value * n, initial][op - 2]
        const error = next > max ? 3 : next < 0n ? 4 : 0
        if (!error) {
          value = next
          count++
        }
        before = check(before, op, op === 5 ? 0n : n, error, encode(initial, value, count))
      }
    }
    check(encode(initial, value, max), 5, 0n, 9)
  }
  check(encode(1n, 2n, 0n), 2, 0n, 6)
  check(new Uint8Array(25).fill(255), 1, 9n, 6)
  for (const length of [0, 24, 26]) {
    requireCheck(run(new Uint8Array(25), 1, 9n, length).code === 8, 'invalid length')
    calls++
  }
  requireCheck(records.length === 8, 'record count')
  const matches = records.map((row, index) => {
    const previous = records[index - 1]?.afterHex ?? null
    const a = compare(row, run, previous),
      b = compare(row, ref, previous)
    requireCheck(a.ok && b.ok && a.out === b.out && a.encoded === b.encoded, 'record ' + row.id)
    return { label: row.label, slot: row.slot, value: a.value, count: a.count }
  })
  return { calls, matches }
}

onmessage = ({ data: { bytes, reference, records, verify, benchmark } }) => {
  try {
    const start = performance.now()
    const module = boundedModule(bytes)
    const { run, memory } = instanceRunner(module)
    const row = records[5]
    const state = fromHex(row.beforeHex).slice(33)
    const n = BigInt(row.operand)
    const t = performance.now()
    const result = run(state, row.tag, n)
    const end = performance.now()
    const checks = verify ? verifyOriginal(run, engine(new WebAssembly.Module(reference)), records) : null
    // Fixed-size timed batch for clocks that round a single call to 0 ms.
    // Only the original, already-verified program gets repeated.
    let batchMs
    if (verify && benchmark) {
      // Exercise the actual module maximum, in the disposable execution worker.
      let blocked = false
      try {
        memory.grow(1)
      } catch (e) {
        blocked = e instanceof RangeError
      }
      requireCheck(blocked, 'fixed memory maximum')
      const begin = performance.now()
      for (let i = 0; i < 10000; i++) run(state, row.tag, n)
      batchMs = performance.now() - begin
    }
    postMessage({
      code: result.code,
      value: result.value,
      count: result.count,
      state: hex(result.state),
      checks,
      ms: end - t,
      setupMs: t - start,
      batchMs,
      memory: memory.buffer.byteLength,
    })
  } catch (e) {
    postMessage({ error: String(e.message || e).slice(0, 512) })
  }
}
