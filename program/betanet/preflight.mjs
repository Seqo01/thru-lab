// Anonymous, read-only. The CLI only sees a new disposable home.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import {
  ABI_MANAGER_PROGRAM_ADDRESS, MANAGER_PROGRAM_ADDRESS, MULTICALL_PROGRAM_ADDRESS,
  UPLOADER_PROGRAM_ADDRESS, Transaction,
} from '@thru/sdk'
import { ConsensusStatus } from '@thru/sdk/proto'
import {
  abi, abiMeta, artifacts, chainId, creationProof, identity, inspect, meta,
  optionalAccount, program, query, rpc, seed, timeout, uploads,
} from './network.mjs'

const mode = process.argv[2] ?? 'check'
assert.ok(['check', 'offline', 'installed'].includes(mode) && process.argv.length <= 3)
const files = await artifacts()
const home = mkdtempSync(join(tmpdir(), 'trace-preflight-'))
const cli = (...args) => execFileSync('thru', args, {
  env: { HOME: home, PATH: process.env.PATH }, encoding: 'utf8', timeout: 20000,
  stdio: ['ignore', 'pipe', 'pipe'],
})
const read = (...args) => JSON.parse(cli('--quiet', '--url', rpc, '--json', ...args))
try {
  const version = cli('--version').trim()
  assert.match(version, /^thru 0\.5\.7(?:\+|$)/)
  const d = read('program', 'derive-manager-accounts', seed).derive_manager_accounts
  assert.equal(d.seed, seed)
  assert.equal(d.ephemeral, false)
  assert.equal(d.manager_program, MANAGER_PROGRAM_ADDRESS)
  assert.equal(d.uploader_program, UPLOADER_PROGRAM_ADDRESS)
  assert.equal(d.program_account, program)
  assert.equal(d.meta_account, meta)
  const buffers = uploads()
  assert.equal(d.uploader.buffer_account, buffers[0].bufferAccountAddress)
  assert.equal(d.uploader.meta_account, buffers[0].metaAccountAddress)
  console.log({ version, rpc, seed, program, meta, abi, abiMeta, buffers })
  if (mode !== 'offline') {
    console.log('UTC', new Date().toISOString(), 'chainId', await identity())
    const cliVersion = read('getversion').getversion
    const { versions } = await query.getVersion({}, timeout)
    assert.ok(versions['thru-node-commit'])
    assert.equal(cliVersion['thru-node-commit'], versions['thru-node-commit'])
    const first = BigInt(read('getheight').getheight.finalized)
    await delay(1500)
    const last = (await query.getHeight({}, timeout)).finalized
    assert.ok(last > first, 'The finalized slot did not advance')
    console.log({ versions, first, last })

    for (const address of [MANAGER_PROGRAM_ADDRESS, ABI_MANAGER_PROGRAM_ADDRESS,
      UPLOADER_PROGRAM_ADDRESS, MULTICALL_PROGRAM_ADDRESS]) {
      await delay(600)
      const account = await optionalAccount(address)
      const flags = account?.meta?.flags
      assert.ok(flags?.isProgram && !flags.isDeleted && !flags.isCompressed && !flags.isEphemeral, address)
      console.log('Management program', address, account.meta.dataSize)
    }
    const result = await inspect(files)
    console.log(result)
    for (const account of [result.program, result.abi]) {
      if (mode === 'installed') {
        assert.equal(account.status, 'present')
        assert.equal(account.bytesMatch, true)
      } else assert.equal(account.status, 'missing', 'Address in use or deployment incomplete')
    }
    for (const pair of buffers) {
      for (const address of [pair.metaAccountAddress, pair.bufferAccountAddress]) {
        await delay(600)
        assert.ok(!(await optionalAccount(address)), 'Temporary account in use: ' + address)
      }
    }
    if (mode === 'check') {
      await delay(1500)
      const proof = await creationProof(program)
      console.log('Program creation proof', proof.slot, proof.bytes.length)
    }
    // This read consumes the full anonymous allowance. Retry it at most once.
    await delay(3000)
    const sample = () => query.listTransactions({
      page: { pageSize: 32, orderBy: 'slot desc' }, minConsensus: ConsensusStatus.FINALIZED,
    }, timeout)
    const { transactions } = await sample().catch(async error => {
      if (error.code !== 8 || !Number.isFinite(error.retryAfterSeconds)) throw error
      await delay(1000 * Math.max(3, error.retryAfterSeconds + 1))
      return sample()
    })
    assert.ok(transactions.length)
    const fees = {}
    for (const tx of transactions) {
      // The decoded header can report zero even when the signed body contains 2.
      const parsed = Transaction.fromProto(tx)
      assert.equal(parsed.chainId, chainId)
      assert.equal(Buffer.from(tx.body).readUInt16LE(44), chainId)
      assert.equal(Buffer.from(tx.body).readBigUInt64LE(16), tx.header.fee)
      const result = tx.executionResult
      if (result?.vmError === 0 && result.executionResult === 0n && result.userErrorCode === 0n)
        fees[tx.header.fee] = (fees[tx.header.fee] ?? 0) + 1
    }
    console.log('Sample', transactions.length, transactions.at(-1).slot, transactions[0].slot,
      'fee distribution for successful transactions', fees)
    if (!fees[0]) console.warn('No zero-fee transactions succeeded in this sample. Review the fees.')
  }
  console.log('Checks complete', mode)
} finally {
  rmSync(home, { recursive: true, force: true })
}
