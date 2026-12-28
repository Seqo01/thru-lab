// Manual entry point only. The pinned CLI signs once. Never call txn execute
// here: CLI v0.5.7 may re-sign and resend after a nonce error.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { setTimeout as delay } from 'node:timers/promises'
import { Pubkey, Transaction, verifyWithDomain } from '@thru/sdk'
import { encodeSignature } from '@thru/sdk/helpers'
import { chainId, client, freshProof, program, query, rpc, timeout } from './network.mjs'
import { address, instruction, payer } from './plan.mjs'
import { directory, explorer, installed, prepare, saveVerified, verify } from './integration.mjs'

const cli = fileURLToPath(new URL('../../.qa/ubuntu/bin/thru', import.meta.url))
const record = new URL('initialize-once.signature', directory)
function cliJson(...args) {
  const output = execFileSync(cli, ['--quiet', '--url', rpc, '--json', ...args],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 30000 })
  return JSON.parse(output)
}

export async function validateWire(wire, data, id = '1') {
  assert.match(id, /^[1-8]$/)
  const tx = Transaction.fromWire(wire)
  assert.equal(tx.chainId, chainId)
  assert.equal(tx.program.toThruFmt(), program)
  assert.equal(tx.feePayer.toThruFmt(), payer)
  assert.equal(tx.fee, 0n)
  assert.equal(tx.expiryAfter, 100)
  assert.deepEqual([tx.requestedComputeUnits, tx.requestedMemoryUnits, tx.requestedStateUnits], [1000000, 64, 1])
  assert.deepEqual(tx.readWriteAccounts.map(k => k.toThruFmt()), [address])
  assert.equal(tx.readOnlyAccounts.length, 0)
  assert.deepEqual(data, instruction(id, data.subarray(15)))
  assert.deepEqual(Buffer.from(tx.instructionData), data)
  const sig = wire.subarray(-64)
  assert.ok(await verifyWithDomain(sig, wire.subarray(0, -64), Pubkey.from(payer).toBytes()))
  return encodeSignature(sig)
}

export async function signStep(id = '1') {
  assert.match(id, /^[1-8]$/)
  const alias = cliJson('keys', 'get', 'trace-a').keys
  assert.equal(alias.name, 'trace-a')
  assert.equal(alias.public_key, payer)
  const data = await prepare(id, true)
  const signed = cliJson('txn', 'sign', program, data.toString('hex'),
    '--fee-payer', 'trace-a', '--readwrite-accounts', address, '--fee', '0',
    '--compute-units', '1000000', '--memory-units', '64', '--state-units', '1',
    '--expiry-after', '100').transaction_sign
  assert.equal(signed.status, 'success')
  const wire = Buffer.from(signed.base64_transaction, 'base64')
  assert.equal(wire.length, signed.size_bytes)
  const signature = await validateWire(wire, data, id)
  if (id === '1') freshProof(data.subarray(15), (await query.getHeight({}, timeout)).locallyExecuted)
  return { wire, signature }
}

// Persist only the public signature before the sole submission. A second
// invocation, even after a transport timeout, can only check this receipt.
export async function submitOnce(path, sign, send, { stopOnSendError = false } = {}) {
  if (existsSync(path)) {
    const saved = readFileSync(path, 'utf8').trim()
    assert.match(saved, /^ts[A-Za-z0-9_-]{88}$/)
    console.log('Found a saved signature. Proceeding with verification only.')
    return saved
  }
  const { wire, signature } = await sign()
  writeFileSync(path, signature + '\n', { flag: 'wx', mode: 0o600, flush: true })
  console.log('Transaction signature', signature)
  let response
  try {
    response = await send({ rawTransaction: wire }, timeout)
  } catch (error) {
    if (stopOnSendError) throw error
    console.error('Submission was not acknowledged. Checking the signature without resubmitting.')
    return signature
  }
  assert.equal(encodeSignature(response.signature.value), signature, 'The RPC returned a different signature')
  return signature
}

export async function confirm(signature, read = verify, pause = delay, id = '1') {
  const end = Date.now() + 120000
  for (;;) {
    await pause(2500)
    try {
      return await read(id, signature)
    } catch (e) {
      // Only public receipt/history reads can repeat. A failed execution,
      // wrong event or wrong state is terminal.
      const pending = e.message === 'Waiting for finalization' ||
        (id === '1' ? [4, 5, 8, 9, 14].includes(e.code) :
          e.code === 5 || (e.code === 9 && /durable cursor|history|finaliz/i.test(e.message)))
      if (!pending || Date.now() >= end) throw e
    }
  }
}

if (import.meta.main) {
  assert.ok(process.argv.length === 3 && process.argv[2] === '--send-once', 'An explicit submission flag is required')
  try {
    await installed()
    mkdirSync(directory, { recursive: true })
    const signature = await submitOnce(record, signStep, (req, opts) => client.ctx.command.sendTransaction(req, opts))
    console.log(explorer(signature))
    const row = await confirm(signature)
    saveVerified(row)
    console.log('Initialize(9) finalized. Value 9, counter 0. The account and event matched the WASM output.')
  } catch (e) {
    // Never print a child process error with its CLI arguments or output.
    console.error(existsSync(record) ? 'Could not confirm success. Check the saved signature. The transaction was not resubmitted.'
      : 'No transaction was submitted. Check the account, deployment, proof and trace-a configuration.')
    if (e.code === 'ERR_ASSERTION' && !e.generatedMessage) console.error(e.message)
    if (Number.isInteger(e.code)) console.error('RPC code', e.code)
    process.exitCode = 1
  }
}
