// Local adapter and ABI differential tests. These buffers are not VM receipts.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { deriveProgramAddress } from '@thru/sdk'
import abi from '../build/abi-js/types.js'

const payer = Buffer.alloc(32, 0x11)
const programAddress = Buffer.alloc(32, 0x22)
const { bytes: address } = deriveProgramAddress({ programAddress, seed: payer, ephemeral: false })
const max = (1n << 64n) - 1n
const names = ['', 'initialize', 'add', 'subtract', 'multiply', 'reset']
const { instance } = await WebAssembly.instantiate(readFileSync('build/trace.wasm'))
const { memory, trace_step, __heap_base } = instance.exports
const offset = __heap_base.value
if (memory.buffer.byteLength < offset + 25) memory.grow(1)
const state = Buffer.from(memory.buffer, offset, 25)

// Synthetic type-2 header, zero siblings, two body words. No ledger proof.
const proof = Buffer.alloc(104)
proof[7] = 0x80

function instruction(op, value = 0n, index = 2, body = proof) {
  const args = op === 1
    ? abi.InitializeArgs.builder().set_account_index(index).set_initial(value).proof().write(body).finish()
    : op === 5
      ? abi.ResetArgs.builder().set_account_index(index)
      : abi.ArithmeticArgs.builder().set_account_index(index).set_operand(value)
  const bytes = abi.TraceInstruction.builder().payload().select(names[op]).writePayload(args).finish().build()
  const validation = abi.TraceInstruction.validate(bytes)
  assert.equal(validation.ok, true)
  assert.equal(validation.consumed, bytes.length)
  return bytes
}

function call(before, bytes, mode = 'normal') {
  const input = Buffer.concat([address, Buffer.of(Number(before !== null)), before ?? Buffer.alloc(58), bytes])
  const output = execFileSync('./build/adapter', [mode], { input })
  assert.equal(output.length, 5 + 58 + 37)
  const [code, created, writable, resized, emitted] = output
  return { code, created, writable, resized, emitted, data: output.subarray(5, 63), event: output.subarray(63) }
}

function step(before, op, value, expectedCode = 0) {
  const result = call(before, instruction(op, value))
  state.set(before ? before.subarray(33) : Buffer.alloc(25))
  const wasmCode = trace_step(offset, state.length, op, value)
  assert.equal(wasmCode, expectedCode)
  assert.equal(result.code, wasmCode)
  assert.equal(result.emitted, Number(!wasmCode))
  assert.equal(result.writable, Number(!wasmCode))
  assert.equal(result.created, Number(!wasmCode && op === 1))
  assert.equal(result.resized, result.created)
  if (wasmCode) {
    assert.deepEqual(result.data, before ?? Buffer.alloc(58))
    assert.deepEqual(state, result.data.subarray(33))
    return before
  }
  assert.deepEqual(result.data, Buffer.concat([Buffer.of(1), payer, state]))
  const account = abi.TraceAccount.from_array(result.data).payload().asStateV1()
  assert.deepEqual(account.get_authority(), [...payer])
  const event = abi.TraceEvent.from_array(result.event)
  assert.deepEqual([event.get_event_type(), event.get_account_index(), event.get_operation(), event.get_operand()],
    [1, 2, op, value])
  assert.deepEqual(result.event.subarray(12), state)
  for (const decoded of [account.get_state(), event.get_post_state()]) {
    assert.deepEqual([decoded.get_schema_version(), decoded.get_initial(), decoded.get_current(), decoded.get_operation_count()],
      [1, state.readBigUInt64LE(1), state.readBigUInt64LE(9), state.readBigUInt64LE(17)])
  }
  return result.data
}

test('host adapter: five ABI operations, serialized account reuse and event bytes vs WASM', () => {
  let data = null
  for (const [op, value, current, count] of [
    [1, 9n, 9n, 0n], [2, 1n, 10n, 1n], [4, 20n, 200n, 2n], [3, 29n, 171n, 3n],
    [5, 0n, 9n, 4n], [2, 3n, 12n, 5n], [4, 5n, 60n, 6n], [2, 17n, 77n, 7n],
  ]) {
    data = step(data, op, value)
    assert.equal(data.readBigUInt64LE(42), current)
    assert.equal(data.readBigUInt64LE(50), count)
  }
})

test('host adapter: arithmetic limits and rejections vs WASM', () => {
  step(null, 2, 1n, 2)
  const full = step(null, 1, max)
  assert.equal(full.readBigUInt64LE(42), max)
  step(full, 1, 9n, 5)
  step(full, 2, 1n, 3)
  step(full, 4, 2n, 3)
  const zero = step(full, 4, 0n)
  assert.equal(zero.readBigUInt64LE(42), 0n)
  step(zero, 3, 1n, 4)
  assert.equal(step(zero, 5, 0n).readBigUInt64LE(42), max)
  const exhausted = Buffer.from(full)
  exhausted.writeBigUInt64LE(max, 50)
  step(exhausted, 2, 0n, 9)
})

test('host adapter: account guards, direct calls and proof framing', () => {
  const account = step(null, 1, 9n)
  const add = instruction(2, 1n)
  const wrongAuthority = Buffer.from(account)
  wrongAuthority[1] ^= 1
  for (const [mode, data, bytes, code] of [
    ['nested', account, add, 19], ['readonly', account, add, 11],
    ['address', account, add, 13], ['owner', account, add, 12],
    ['compressed', account, add, 20], ['normal', wrongAuthority, add, 13],
    ['normal', account, instruction(2, 1n, 1), 10], ['normal', account, instruction(2, 1n, 3), 10],
    ['normal', null, instruction(1, 9n, 2, Buffer.alloc(104)), 14],
    ['normal', null, instruction(1, 9n, 2, proof.subarray(0, 103)), 14],
  ]) {
    const result = call(data, bytes, mode)
    assert.deepEqual([result.code, result.created, result.writable, result.emitted], [code, 0, 0, 0])
    assert.deepEqual(result.data, data ?? Buffer.alloc(58))
  }
})

test('host adapter: syscall failures request revert, including after writing', () => {
  for (const [mode, code] of [['create', 15], ['write', 16], ['resize', 17]]) {
    const result = call(null, instruction(1, 9n), mode)
    assert.equal(result.code, code)
    assert.equal(result.emitted, 0)
  }
  const account = step(null, 1, 9n)
  const result = call(account, instruction(2, 1n), 'event')
  assert.equal(result.code, 18)
  assert.equal(result.emitted, 0)
  // The mock deliberately exposes the write. Only ThruVM can prove rollback.
  assert.equal(result.data.readBigUInt64LE(42), 10n)
})
