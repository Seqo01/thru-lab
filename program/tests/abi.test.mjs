import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { reflectAccount, reflectEvent, reflectInstruction, errorVariants } from '@thru/sdk/abi'

const yaml = readFileSync(new URL('../trace.abi.yaml', import.meta.url), 'utf8')
const hex = (value) => ({ type: 'hex', value })
const fields = (record) => Object.fromEntries(record.value.fields)
const unwrap = (ref) => fields(ref.value.value)

test('all instruction variants reflect with little-endian indices and exact operands', async () => {
  const names = ['initialize', 'add', 'subtract', 'multiply', 'reset']
  for (const [i, name] of names.entries()) {
    // Two opaque proof bytes exercise the ABI length field, not VM verification.
    const tail = i === 0 ? '020000004142' : ''
    const value = i === 4 ? '' : '2a00000000000000'
    const root = fields(await reflectInstruction(yaml, hex('0' + (i + 1) + '0301' + value + tail)))
    assert.equal(root.payload.value.variant_name, name)
    const args = unwrap(root.payload.value.variant_value)
    assert.equal(args.account_index.value.value, 259)
    if (i === 0) {
      assert.equal(args.initial.value.value, 42)
      assert.equal(args.proof_size.value.value, 2)
    } else if (i !== 4) assert.equal(args.operand.value.value, 42)
  }
})

test('account and event expose the same post-state as the C protocol vector', async () => {
  const post = '01' + '0700000000000000' + '3100000000000000' + '0100000000000000'
  const account = fields(await reflectAccount(yaml, hex('012a' + '00'.repeat(31) + post)))
  assert.equal(account.payload.value.variant_name, 'state_v1')
  const state = unwrap(unwrap(account.payload.value.variant_value).state)
  const event = fields(await reflectEvent(yaml, hex('010301022a00000000000000' + post)))
  assert.equal(event.account_index.value.value, 259)
  assert.equal(event.operand.value.value, 42)
  assert.equal(event.operation.value.value, 2)
  const values = (record) => Object.values(record).map((field) => field.value.value)
  assert.deepEqual(values(state), [1, 7, 49, 1])
  assert.deepEqual(values(unwrap(event.post_state)), values(state))
})

test('revert code names cover both the pure engine and adapter', async () => {
  const errors = await errorVariants(yaml)
  assert.equal(errors.length, 20)
  assert.deepEqual(
    errors.map((e) => Number(e.code)),
    Array.from({ length: 20 }, (_, i) => i + 1),
  )
  assert.equal(errors[2].name, 'overflow')
  assert.equal(errors[12].name, 'unauthorized')
})
