// No CLI, private keys or RPC. Inject an in-memory transport and receipt.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { encodeSignature } from '@thru/sdk/helpers'
import { confirm, submitOnce } from './initialize-once.mjs'

const value = new Uint8Array(64).fill(7)
const signature = encodeSignature(value)
const wire = Buffer.alloc(1)
for (const lost of [false, true]) {
  test('only one signing and submission, lost acknowledgement = ' + lost, async () => {
    const path = join(mkdtempSync(join(tmpdir(), 'trace-once-')), 'sig')
    let signs = 0, sends = 0
    const sign = async () => { signs++; return { signature, wire } }
    const send = async ({ rawTransaction }) => {
      sends++
      assert.equal(rawTransaction, wire)
      if (lost) throw Error('timeout')
      return { signature: { value } }
    }
    assert.equal(await submitOnce(path, sign, send), signature)
    assert.equal(readFileSync(path, 'utf8').trim(), signature)
    assert.equal(await submitOnce(path, sign, send), signature)
    assert.equal(signs, 1)
    assert.equal(sends, 1)
  })
}
test('only incomplete public reads may repeat, never a rejected transaction', async () => {
  let reads = 0
  const pause = async () => {}
  const row = await confirm(signature, async (step, sig) => {
    assert.equal(sig, signature)
    assert.equal(step, '1')
    reads++
    if (reads === 1) throw Object.assign(Error(), { code: 5 })
    if (reads === 2) assert.ok(false, 'Waiting for finalization')
    return { value: 9n }
  }, pause)
  assert.equal(row.value, 9n)
  assert.equal(reads, 3)
  await assert.rejects(confirm(signature, async () => {
    reads++
    assert.equal(-765, 0, 'The VM rejected the transaction')
  }, pause), /The VM rejected the transaction/)
  assert.equal(reads, 4)
})
