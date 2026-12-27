// Compare the actual freestanding C export against an independent BigInt model.
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const binary = readFileSync(new URL('../build/trace.wasm', import.meta.url))
const { module, instance } = await WebAssembly.instantiate(binary)
assert.deepEqual(WebAssembly.Module.imports(module), [])
const { memory, trace_step, __heap_base } = instance.exports
const address = __heap_base.value
if (memory.buffer.byteLength < address + 25) memory.grow(1)
const bytes = new Uint8Array(memory.buffer, address, 25)
const view = new DataView(memory.buffer, address, 25)
const max = (1n << 64n) - 1n
let calls = 0

function step(op, operand, expected) {
  const before = bytes.slice()
  assert.equal(trace_step(address, 25, op, operand), expected)
  if (expected) assert.deepEqual(bytes, before)
  calls++
}

for (const initial of [0n, 7n, 1n << 63n, max]) {
  bytes.fill(0)
  step(2, 1n, 2)
  step(1, initial, 0)
  step(1, initial, 5)
  step(0, 0n, 1)
  step(258, 1n, 1)
  step(5, 1n, 7)
  let current = initial
  let count = 0n
  for (const operand of [0n, 1n, 2n, 123456789n, max / 2n, max]) {
    for (const op of [2, 3, 4, 5, 3, 2, 4, 5]) {
      const next = [current + operand, current - operand, current * operand, initial][op - 2]
      const error = next > max ? 3 : next < 0n ? 4 : 0
      step(op, op === 5 ? 0n : operand, error)
      if (!error) {
        current = next
        count++
      }
      assert.equal(bytes[0], 1)
      assert.equal(view.getBigUint64(1, true), initial)
      assert.equal(view.getBigUint64(9, true), current)
      assert.equal(view.getBigUint64(17, true), count)
    }
  }
  view.setBigUint64(17, max, true)
  step(5, 0n, 9)
}
console.log('Freestanding WASM checked against BigInt:', calls, 'calls passed')
