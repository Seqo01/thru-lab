import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import type { Transaction } from '@thru/sdk/proto'
import { blockTime, debugJson, normalize, signatureBytes } from '../src/trace/normalize.ts'

// Captured from Betanet GetTransaction FULL on 2026-12-22. Only used in tests.
const sample: Transaction = JSON.parse(
  readFileSync(new URL('./11998393.json', import.meta.url), 'utf8'),
  (key, v) => {
    if (['value', 'payload', 'body'].includes(key)) return new Uint8Array(Buffer.from(v, 'base64'))
    if (
      typeof v === 'string' &&
      ['slot', 'fee', 'nonce', 'startSlot', 'userErrorCode', 'executionResult'].includes(key)
    )
      return BigInt(v)
    return v
  },
)

test('the full response matches the independent explorer reading', () => {
  const tx = normalize(sample)
  assert.equal(
    tx.signature,
    'tsW_-jHfqEFR9WJ7OQvCdUoaNbI-JJeKWk96DYatoBrK25ee7gbAMlaGZJUv0Qnv1f9rf0T6KTXvR1Yl1dDvRqCiEA',
  )
  assert.equal(tx.slot, 11998393n)
  assert.equal(tx.status, 'VM success')
  assert.equal(tx.fee, 0n)
  assert.equal(tx.requested, 300000)
  assert.equal(tx.consumed, 21564)
  assert.equal(tx.programName, 'Token Program')
  assert.equal(tx.instruction, '030300020000004408000000000000')
  assert.deepEqual(
    tx.accounts.map((a) => [a.index, a.access]),
    [
      [2, 'Writable'],
      [3, 'Writable'],
    ],
  )
  assert.equal(tx.events?.[0].payload.length, 242)
  assert.equal(tx.events?.[0].program, tx.program)
  assert.deepEqual(signatureBytes(tx.signature), sample.signature?.value)
})

test('signature-only data does not invent a result, fee or instruction', () => {
  const partial = normalize({ $typeName: sample.$typeName, signature: sample.signature })
  for (const item of [
    partial.status,
    partial.fee,
    partial.consumed,
    partial.instruction,
    partial.eventCount,
    partial.program,
  ])
    assert.equal(item, undefined)
  assert.deepEqual(partial.accounts, [])
  assert.throws(() => signatureBytes('not a signature'))
  assert.throws(() => signatureBytes(normalize(sample).signature.slice(0, -1) + 'B'))
})

test('edge cases retain exact quantities, account indices and opaque programs', () => {
  const tx = structuredClone(sample)
  tx.header!.programPubkey = tx.header!.feePayerPubkey
  tx.body = undefined
  tx.header!.fee = 2n ** 63n + 1n
  tx.header!.readwriteAccountsCount = 1
  tx.header!.readonlyAccountsCount = 1
  const result = tx.executionResult!
  result.readonlyAccounts.push(result.readwriteAccounts.pop()!)
  result.vmError = -765
  const detail = normalize(tx)
  assert.equal(detail.programName, undefined)
  assert.equal(detail.status, 'VM error')
  assert.equal(detail.fee, 9223372036854775809n)
  assert.equal(detail.accounts[1].index, 3)
  assert.equal(detail.accounts[1].access, 'Read-only')
  assert.equal(JSON.parse(debugJson(tx)).header.fee, '9223372036854775809')
  assert.equal(blockTime({ seconds: 1797970854n, nanos: 701335892 }), '2026-12-22T20:20:54.701335892Z')
})
