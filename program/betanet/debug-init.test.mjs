import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Pubkey } from '@thru/sdk'
import { createThruClient } from '@thru/sdk/client'
import { decodeSignature } from '@thru/sdk/helpers'
import { program } from './network.mjs'
import { createReturn, failedSignature, replay } from './debug-init.mjs'

test('debug uses the bound SDK timeout and a single authenticated read with the public signature', async () => {
  let count = 0
  const apiKey = 'thru_' + 'a'.repeat(32) // synthetic, never contacts a server
  const client = createThruClient({
    apiKey, callOptions: { timeoutMs: 180000 },
    transport: {
      async unary(method, signal, timeout, headers, input) {
        count++
        assert.equal(method.name, 'DebugReExecute')
        assert.equal(timeout, 180000)
        assert.ok(signal)
        assert.ok(new Headers(headers).get('authorization') === 'Bearer ' + apiKey)
        assert.deepEqual(input.signature.value, decodeSignature(failedSignature))
        assert.equal(input.includeMemoryDump, false)
        assert.equal(input.includeAccountData, false)
        const transaction = {
          signature: input.signature, slot: 12475134n,
          header: { programPubkey: { value: Pubkey.from(program).toBytes() } },
          executionResult: { vmError: -765, userErrorCode: 15n, executionResult: BigInt.asUintN(64, -4n) },
        }
        return { message: { transaction, trace: 'test-only' } }
      },
    },
  })
  assert.equal(await replay(client, 180000), 'test-only')
  assert.equal(count, 1)
})

test('synthetic trace needs exact branch PCs and x10 before the application overwrites it', () => {
  const trace = ['e20: 00000073 ecall', 'e24: 60a6 ld', 'e26: 6406 ld', 'e28: 74e2 ld',
    'e2a: 6161 addi', 'e2c: 8082 ret', '2a8: e149 bnez  [a0(10): 0xffffffffffffffdf]',
    '32a: 453d li  [a0(10): 0x000000000000000f]'].map(l => '[1][2](0) 03000' + l).join('\n')
  assert.deepEqual(createReturn(trace), { code: '-33', name: 'INVALID_PROOF_SLOT' })
  assert.equal(createReturn(trace.replace('e149', 'e150')), null)
  assert.equal(createReturn(trace.replace('2a8:', '2aa:')), null)
  assert.equal(createReturn(trace.replace('a0(10)', 'a1(11)')), null)
  assert.equal(createReturn(''), null)
})
