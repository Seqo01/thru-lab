// Synthetic inputs only. No RPC, real signer, or writes to the live ledger of receipts.
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { test } from 'node:test'
import { Pubkey } from '@thru/sdk'
import { encodeSignature } from '@thru/sdk/helpers'
import { program } from './network.mjs'
import { compare, json } from './integration.mjs'
import { expected } from './plan.mjs'
import { markdown } from './report.mjs'
import { runSequence } from './run-remaining.mjs'

const bytes = id => new Uint8Array(64).fill(Number(id))
const sig = id => encodeSignature(bytes(id))
const account = (data, slot) => data && ({
  meta: { owner: { value: Pubkey.from(program).toBytes() }, flags: {}, dataSize: 58 },
  data: { data }, versionContext: { slot, blockOffset: 168 },
})

function fixture() {
  const root = pathToFileURL(mkdtempSync(join(tmpdir(), 'trace-steps-')) + '/')
  const path = name => new URL(name, root)
  const rows = []
  const sent = []
  const signed = []
  const state = { sent, signed, rows, path, reports: 0 }
  writeFileSync(path('1.json'), json({ signature: sig(1) }))
  state.options = {
    root, pause: async () => {}, check: async () => {},
    sign: async id => {
      assert.equal(rows.at(-1).id, String(Number(id) - 1))
      signed.push(id)
      return { wire: Buffer.of(Number(id)), signature: sig(id) }
    },
    send: async ({ rawTransaction }) => {
      const id = rawTransaction[0]
      sent.push(id)
      assert.equal(readFileSync(path(id + '.signature'), 'utf8').trim(), sig(id))
      if (state.drop === id) throw Error('ack lost')
      return { signature: { value: bytes(state.wrongSig === id ? 99 : id) } }
    },
    read: async (id, signature, onReceipt) => {
      assert.equal(signature, sig(id))
      if (state.pending === id) {
        state.pending = null
        throw Object.assign(Error('waiting'), { code: 5 })
      }
      const slot = 100n + BigInt(id)
      const metrics = { signature, slot, blockOffset: 168, consumedComputeUnits: Number(id), fee: 0n,
        vmError: state.revert === id ? -765 : 0, executionResult: 0n, userErrorCode: 0n }
      onReceipt(metrics)
      const { before, after, event } = expected(id)
      if (state.badEvent === id) event[4] ^= 1
      if (state.badState === id) after[42] ^= 1
      return compare(id, account(before, slot - 1n), account(after, slot), metrics, {
        ...metrics, eventsCount: 1, events: [{ callIdx: 0, programIdx: 1,
          program: { value: Pubkey.from(program).toBytes() }, payload: event }],
      })
    },
    save: row => {
      rows.push(row)
      writeFileSync(path(row.id + '.json'), json(row))
    },
    report: async () => {
      state.reports++
      const md = markdown(rows[0], rows, rows[0])
      assert.match(md, /value 77, counter 7/)
      assert.match(md, /The seven transactions used 35 CU and cost 0 raw units/)
      return rows
    },
  }
  return state
}

test('seven sequential submissions, each verified first, then report and read-only rerun', async () => {
  const f = fixture()
  f.pending = '3'
  await runSequence(f.options)
  assert.deepEqual(f.sent, [2, 3, 4, 5, 6, 7, 8])
  assert.deepEqual(f.rows.map(r => r.after.value), [9n, 10n, 200n, 171n, 9n, 12n, 60n, 77n])
  assert.equal(f.reports, 1)
  f.rows.length = 0
  await runSequence(f.options)
  assert.equal(f.sent.length, 7)
  assert.equal(f.signed.length, 7)
  assert.equal(f.reports, 2)
})

for (const fault of ['revert', 'badEvent', 'badState']) {
  test('stop before step 5 on ' + fault + ', retain metrics without retry', async () => {
    const f = fixture()
    f[fault] = '4'
    await assert.rejects(runSequence(f.options))
    assert.deepEqual(f.sent, [2, 3, 4])
    assert.ok(!existsSync(f.path('4.json')))
    const metrics = JSON.parse(readFileSync(f.path('4.metrics.json'), 'utf8'))
    assert.equal(metrics.slot, '104')
    assert.equal(metrics.signature, sig(4))
    assert.equal(f.reports, 0)
    f.rows.length = 0
    await assert.rejects(runSequence(f.options))
    assert.deepEqual(f.signed, ['2', '3', '4'])
    assert.deepEqual(f.sent, [2, 3, 4])
  })
}

for (const fault of ['drop', 'wrongSig']) {
  test('immediate halt on ' + fault + ', manual resume reads pending signature first', async () => {
    const f = fixture()
    f[fault] = 3
    await assert.rejects(runSequence(f.options))
    assert.deepEqual(f.sent, [2, 3])
    assert.equal(f.rows.length, 2)
    assert.equal(f.reports, 0)
    f.rows.length = 0
    await runSequence(f.options)
    assert.deepEqual(f.sent, [2, 3, 4, 5, 6, 7, 8])
  })
}

test('no signing when the initial state or saved sequence is wrong', async () => {
  const f = fixture()
  f.badState = '1'
  await assert.rejects(runSequence(f.options))
  writeFileSync(f.path('4.signature'), sig(4))
  f.badState = null
  await assert.rejects(runSequence(f.options))
  assert.deepEqual(f.signed, [])
})
