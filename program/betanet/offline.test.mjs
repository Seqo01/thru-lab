// Synthetic public bytes only. These tests never invoke RPC or the CLI.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Pubkey } from '@thru/sdk'
import { abi, abiMeta, artifacts, checkProofShape, freshProof, meta, program, uploads } from './network.mjs'
import { checkResult, expected, instruction, steps } from './integration.mjs'
import { compare } from './integration.mjs'
import { address, ids, preview, scenario, transition } from './plan.mjs'

test('program, official ABI and both uploads have distinct pinned targets', async () => {
  await artifacts()
  assert.equal(program, 'taY3Tybs8MNSsHfJ1HNvLmz_0Vy7bCTHxzgudcueMDDh3V')
  assert.equal(abi, 'tarQy0WhMzMacf28dQCwYZz7zP7KTbmdolCcHVf6JKQPK5')
  const temp = uploads().flatMap(pair => [pair.metaAccountAddress, pair.bufferAccountAddress])
  assert.equal(new Set([program, meta, abi, abiMeta, ...temp]).size, 8)
})

test('eight instructions match the C wire format and WASM state sequence', () => {
  const payer = Buffer.alloc(32, 17)
  const proof = Buffer.alloc(104)
  proof[7] = 128 // framing only
  let previous = null
  for (const [i, [tag, operand, current]] of steps.entries()) {
    const bytes = instruction(i + 1, proof)
    assert.equal(bytes.length, tag === 1 ? 119 : tag === 5 ? 3 : 11)
    assert.equal(bytes[0], tag)
    assert.equal(bytes.readUInt16LE(1), 2)
    if (tag !== 5) assert.equal(bytes.readBigUInt64LE(3), operand)
    if (tag === 1) {
      assert.equal(bytes.readUInt32LE(11), 104)
      assert.deepEqual(bytes.subarray(15), proof)
    }
    const { before, after, event } = expected(i + 1, payer)
    assert.deepEqual(before, previous)
    assert.equal(after.readBigUInt64LE(42), current)
    assert.equal(after.readBigUInt64LE(50), BigInt(i))
    assert.deepEqual(event.subarray(12), after.subarray(33))
    previous = after
  }
  assert.throws(() => instruction(1, Buffer.alloc(104)))
  proof[8] = 1
  assert.throws(() => instruction(1, proof))
})

test('receipt checks reject mismatched events and failed execution', () => {
  const { event } = expected(2, Buffer.alloc(32, 17))
  const record = { callIdx: 0, programIdx: 1, program: { value: Pubkey.from(program).toBytes() }, payload: event }
  const result = { vmError: 0, executionResult: 0n, userErrorCode: 0n, eventsCount: 1, events: [record] }
  checkResult(result, event)
  for (const change of [{ vmError: 1 }, { userErrorCode: 18n }, { executionResult: 1n },
    { events: [] }, { events: [{ ...record, callIdx: 1 }] }, { events: [{ ...record, payload: Buffer.alloc(37) }] }])
    assert.throws(() => checkResult({ ...result, ...change }, event))
})

function account(data, slot) {
  return data && {
    versionContext: { slot, blockOffset: 168 },
    meta: { owner: { value: Pubkey.from(program).toBytes() }, dataSize: 58, balance: 0n, flags: {} },
    data: { data: Buffer.from(data) },
  }
}

test('all previews target Betanet and trace-a only, with explicit account access and limits', () => {
  for (const id of ids) {
    const { target, readonly } = scenario(id)
    assert.equal(target === address, id !== 'auth')
    assert.equal(readonly, id === 'readonly')
    const command = preview(id)
    if (id === '1') {
      assert.equal(command, '.qa/ubuntu/node-v24.24.0-linux-x64/bin/node program/betanet/initialize-once.mjs --send-once')
      continue
    }
    assert.deepEqual(command.split(' '), [
      'thru', '--url', 'https://rpc.betanet.thru.org', '--json', 'txn', 'execute', program,
      instruction(id).toString('hex'), '--fee-payer', 'trace-a',
      readonly ? '--readonly-accounts' : '--readwrite-accounts', target,
      '--fee', '0', '--compute-units', '1000000', '--memory-units', '64', '--state-units', '1',
    ])
  }
  assert.throws(() => preview('9'))
  assert.throws(() => instruction('1'))
})

test('the captured creation proof is stale even at CLI start, independent of transaction expiry', () => {
  const proof = Buffer.from('2e59be0000000080' + '00'.repeat(96), 'hex')
  const slot = checkProofShape(proof)
  assert.equal(slot, 12474670n)
  assert.equal(freshProof(proof, slot + 32n), proof)
  for (const at of [slot - 1n, slot + 33n, 12475131n, 12475134n])
    assert.throws(() => freshProof(proof, at))
  assert.equal(instruction(1, proof).toString('hex'), '010200090000000000000068000000' + proof.toString('hex'))
})

test('verify persisted account bytes, version, decoded events and WASM for all eight steps', () => {
  const position = { slot: 2n, blockOffset: 168 }
  for (const id of ids.slice(0, 8)) {
    const { before, after, event } = expected(id)
    const pre = account(before, 1n)
    const post = account(after, 2n)
    const result = { vmError: 0, executionResult: 0n, userErrorCode: 0n, eventsCount: 1,
      events: [{ program: { value: Pubkey.from(program).toBytes() }, programIdx: 1, callIdx: 0, payload: event }] }
    const row = compare(id, pre, post, position, result)
    assert.equal(row.event.value, steps[Number(id) - 1][2])
    assert.equal(row.event.count, BigInt(id) - 1n)
    assert.equal(row.event.operand, steps[Number(id) - 1][1])
    assert.equal(row.wasmCode, 0)
    assert.throws(() => compare(id, pre, post, { ...position, blockOffset: 169 }, result))
    post.data.data[42] ^= 1
    assert.throws(() => compare(id, pre, post, position, result))
  }
})

test('only program reverts with exact codes, zero events and identical states satisfy negative cases', () => {
  const position = { slot: 2n, blockOffset: 168 }
  for (const id of ids.slice(8)) {
    const { before, after } = expected(id)
    const { error } = scenario(id)
    const result = { vmError: -765, executionResult: BigInt.asUintN(64, -4n), userErrorCode: BigInt(error),
      eventsCount: 0, events: [], errorProgramAccIdx: 1 }
    const pre = account(before, 1n)
    const post = account(after, 1n)
    const row = compare(id, pre, post, position, result)
    assert.equal(row.wasmCode, error > 4 ? null : error)
    assert.deepEqual(row.before, row.after)
    for (const change of [{ vmError: -767 }, { userErrorCode: 0n }, { errorProgramAccIdx: 2 },
      { executionResult: 0n }, { executionResult: BigInt(error) }, { eventsCount: 1 }, { events: [{}] }])
      assert.throws(() => compare(id, pre, post, position, { ...result, ...change }))
    post.data.data[50] ^= 1
    assert.throws(() => compare(id, pre, post, position, result))
  }
})

test('WASM reaches both exact u64 limits and rejects overflow with no mutation', () => {
  const { after } = expected(8)
  const max = 2n ** 64n - 1n
  for (const [tag, n, target] of [[2, max - 77n, max], [3, 77n, 0n], [4, 0n, 0n]]) {
    const out = transition(after, tag, n)
    assert.equal(out.code, 0)
    assert.equal(out.state.readBigUInt64LE(9), target)
  }
  const exhausted = Buffer.from(after)
  exhausted.writeBigUInt64LE(max, 50)
  const out = transition(exhausted, 2, 1n)
  assert.equal(out.code, 9)
  assert.deepEqual(out.state, exhausted.subarray(33))
})
