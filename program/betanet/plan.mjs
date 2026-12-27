import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { deriveProgramAddress, Pubkey } from '@thru/sdk'
import { checkProofShape, program, rpc } from './network.mjs'

export const authority = 'tavklVuz3qvUGTvrd6M5b4tQByUcYxkztloIaGk2IfKfX_'
export const payer = 'tawdcKEDG0u3Pkp3aZ1ycvpyLRe4uR5vU9qQVh2FXpiBud'
const pda = key => deriveProgramAddress({
  programAddress: program, seed: Pubkey.from(key).toBytes(), ephemeral: false,
}).address
export const address = pda(payer)
const other = pda(authority)
assert.equal(address, 'tabNHj3TQvoy78DuLrhKwW7b0ImQEmudO-bUECRQgB8gH7')
assert.notEqual(address, other)
export const wasm = readFileSync(new URL('../build/trace.wasm', import.meta.url))
export const wasmHash = createHash('sha256').update(wasm).digest('hex')
assert.equal(wasmHash, '1e2cb629e619eeaa0b5b8fc1d1a9a427f6880bad9f8f7f86d1b664487364488c')
const module = new WebAssembly.Module(wasm)

export const operations = ['', 'Initialize', 'Add', 'Subtract', 'Multiply', 'Reset']
export const steps = [
  [1, 9n, 9n], [2, 1n, 10n], [4, 20n, 200n], [3, 29n, 171n],
  [5, 0n, 9n], [2, 3n, 12n], [4, 5n, 60n], [2, 17n, 77n],
]
const max = (1n << 64n) - 1n
// Independent optional reverts after step 8. Never use the deployment signer.
const negatives = [
  ['auth', 2, 1n, 13, other], ['readonly', 2, 1n, 11, address],
  ['add-max', 2, max - 76n, 3, address], ['mul-max', 4, max / 77n + 1n, 3, address],
  ['sub-zero', 3, 78n, 4, address],
]
export const ids = [...steps.map((_, i) => String(i + 1)), ...negatives.map(n => n[0])]
export function scenario(step) {
  const id = String(step)
  assert.ok(ids.includes(id), 'Geçersiz test adımı')
  const [, tag, operand, error, target] = negatives.find(n => n[0] === id) ??
    [id, ...steps[Number(id) - 1].slice(0, 2), 0, address]
  const label = operations[tag] + (tag === 5 ? '' : '(' + operand + ')')
  return { id, label, tag, operand, error, target, readonly: id === 'readonly' }
}

export function instruction(step, proof) {
  const { tag, operand } = scenario(step)
  const data = Buffer.alloc(tag === 5 ? 3 : tag === 1 ? 15 : 11)
  data[0] = tag
  data.writeUInt16LE(2, 1)
  if (tag !== 5) data.writeBigUInt64LE(operand, 3)
  if (tag !== 1) return data
  checkProofShape(proof)
  data.writeUInt32LE(proof.length, 11)
  return Buffer.concat([data, proof])
}

export function preview(step) {
  const { target, readonly } = scenario(step)
  if (String(step) === '1') return '.qa/ubuntu/node-v24.24.0-linux-x64/bin/node program/betanet/initialize-once.mjs --send-once'
  return ['thru', '--url', rpc, '--json', 'txn', 'execute', program, instruction(step).toString('hex'),
    '--fee-payer', 'trace-a', readonly ? '--readonly-accounts' : '--readwrite-accounts', target,
    '--fee', '0', '--compute-units', '1000000', '--memory-units', '64', '--state-units', '1'].join(' ')
}

export function transition(before, tag, operand) {
  const { memory, trace_step, __heap_base } = new WebAssembly.Instance(module).exports
  const offset = __heap_base.value
  if (memory.buffer.byteLength < offset + 25) memory.grow(1)
  const state = Buffer.from(memory.buffer, offset, 25)
  state.set(before ? before.subarray(33) : Buffer.alloc(25))
  const code = trace_step(offset, 25, tag, operand)
  return { code, state: Buffer.from(state) }
}

export function expected(step, key = Pubkey.from(payer).toBytes()) {
  const { tag, operand, error } = scenario(step)
  let before = null, after = null
  for (let i = 0; i < (error ? 8 : Number(step)); i++) {
    before = after
    const [op, n, current] = steps[i]
    const { code, state } = transition(before, op, n)
    assert.equal(code, 0)
    assert.equal(state[0], 1)
    assert.equal(state.readBigUInt64LE(1), 9n)
    assert.equal(state.readBigUInt64LE(9), current)
    assert.equal(state.readBigUInt64LE(17), BigInt(i))
    after = Buffer.concat([Buffer.of(1), key, state])
  }
  if (error) return { before: after, after, event: null }
  const event = Buffer.alloc(37)
  event.set([1, 2, 0, tag])
  event.writeBigUInt64LE(operand, 4)
  event.set(after.subarray(33), 12)
  return { before, after, event }
}

export function decodeState(bytes) {
  assert.equal(bytes.length, 25)
  assert.equal(bytes[0], 1)
  return { initial: bytes.readBigUInt64LE(1), value: bytes.readBigUInt64LE(9), count: bytes.readBigUInt64LE(17) }
}

export function decodeEvent(bytes) {
  assert.equal(bytes.length, 37)
  assert.equal(bytes[0], 1)
  assert.equal(bytes.readUInt16LE(1), 2)
  assert.ok(operations[bytes[3]])
  return { index: 2, operation: operations[bytes[3]], operand: bytes.readBigUInt64LE(4),
    ...decodeState(bytes.subarray(12)), hex: bytes.toString('hex') }
}
