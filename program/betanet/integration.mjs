// Read-only. No CLI invocation or local signer. Save only authenticated public RPC evidence.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, existsSync, writeFileSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'
import { EOA_PROGRAM_ID, Pubkey, Transaction } from '@thru/sdk'
import { decodeSignature, encodeSignature } from '@thru/sdk/helpers'
import { AccountView, ConsensusStatus, TransactionView } from '@thru/sdk/proto'
import {
  artifacts, chainId, creationProof, freshProof, identity, inspect, optionalAccount, program, query, timeout,
} from './network.mjs'
import {
  address, authority, decodeEvent, decodeState, expected, instruction, payer, preview, scenario, transition,
} from './plan.mjs'
export { expected, instruction, steps } from './plan.mjs'

export const directory = new URL('../build/betanet/', import.meta.url)
export const file = id => new URL(scenario(id).id + '.json', directory)
export const json = data => JSON.stringify(data, (_, v) => typeof v === 'bigint' ? String(v) : v, 2)
const fmt = key => Pubkey.from(key.value).toThruFmt()
export const explorer = signature => 'https://scan.thru.org/tx/' + signature + '?network=betanet'

export async function installed() {
  await identity()
  const deployed = await inspect(await artifacts())
  for (const account of [deployed.program, deployed.abi]) {
    assert.equal(account.status, 'present')
    assert.equal(account.bytesMatch, true)
    assert.equal(account.state, 0)
  }
  assert.equal(deployed.program.authorityAddress, authority)
  assert.equal(deployed.program.version, 0n)
  assert.equal(deployed.abi.revision, 0n)
}

export function checkResult(result, event, error = 0) {
  assert.equal(result.vmError, error ? -765 : 0, 'Unexpected VM result')
  // Direct C tsdk_revert halts with SIGFAULT (-4 as u64). The app code lives in userErrorCode.
  assert.equal(result.executionResult, error ? BigInt.asUintN(64, -4n) : 0n)
  assert.equal(result.userErrorCode, BigInt(error))
  assert.equal(result.eventsCount, error ? 0 : 1)
  assert.equal(result.events.length, result.eventsCount)
  if (error) {
    assert.equal(result.errorProgramAccIdx, 1)
    return null
  }
  const [record] = result.events
  assert.equal(record.callIdx, 0)
  assert.equal(record.programIdx, 1)
  assert.equal(fmt(record.program), program)
  const payload = Buffer.from(record.payload)
  assert.deepEqual(payload, event)
  return decodeEvent(payload)
}

export async function receipt(signature) {
  assert.match(signature, /^ts[A-Za-z0-9_-]{88}$/)
  const value = decodeSignature(signature)
  assert.equal(encodeSignature(value), signature)
  const tx = await query.getTransaction({
    signature: { value }, view: TransactionView.FULL, minConsensus: ConsensusStatus.FINALIZED,
  }, timeout)
  assert.equal(encodeSignature(tx.signature.value), signature)
  const parsed = Transaction.fromProto(tx)
  assert.equal(parsed.chainId, chainId)
  assert.equal(Buffer.from(tx.body).readUInt16LE(44), chainId)
  assert.equal(parsed.program.toThruFmt(), fmt(tx.header.programPubkey))
  assert.equal(parsed.feePayer.toThruFmt(), fmt(tx.header.feePayerPubkey))
  assert.equal(parsed.fee, tx.header.fee)
  assert.equal(Buffer.from(tx.body).readBigUInt64LE(16), parsed.fee)
  assert.ok(Number.isInteger(tx.blockOffset))
  assert.ok(tx.slot > 0n && tx.slot <= (await query.getHeight({}, timeout)).finalized, 'Waiting for finalization')
  const { consumedComputeUnits, consumedMemoryUnits, consumedStateUnits, vmError,
    executionResult, userErrorCode, eventsCount } = tx.executionResult
  const metrics = { signature, explorer: explorer(signature), slot: tx.slot, blockOffset: tx.blockOffset,
    program: parsed.program.toThruFmt(), payer: parsed.feePayer.toThruFmt(), fee: parsed.fee,
    nonce: parsed.nonce, consumedComputeUnits, consumedMemoryUnits, consumedStateUnits,
    vmError, executionResult, userErrorCode, eventsCount }
  return { parsed, metrics, result: tx.executionResult, wire: Buffer.from(tx.body) }
}

// An absent account is only a gRPC NOT_FOUND. Never treat an RPC failure as absence.
export async function snapshot(target, slot) {
  await delay(650)
  try {
    const a = await query.getAccount({
      address: { value: Pubkey.from(target).toBytes() }, view: AccountView.FULL,
      versionContext: { version: { case: 'slot', value: slot } },
    }, timeout)
    assert.equal(fmt(a.address), target)
    assert.ok(a.versionContext.slot <= slot)
    return a
  } catch (e) {
    if (e.code === 5) return null
    throw e
  }
}

function checkAccount(a, expectedBytes) {
  if (!expectedBytes) return assert.equal(a, null, 'Expected the account to be absent')
  assert.ok(a, 'State account not found')
  assert.equal(fmt(a.meta.owner), program)
  assert.equal(a.meta.dataSize, 58)
  const f = a.meta.flags
  assert.ok(!f.isDeleted && !f.isEphemeral && !f.isProgram && !f.isCompressed)
  const bytes = Buffer.from(a.data.data)
  assert.deepEqual(bytes, expectedBytes, 'Account data does not match the WASM output')
  return bytes
}

export function compare(id, pre, post, metrics, result) {
  const { error, tag, operand, label } = scenario(id)
  const plan = expected(id)
  const before = checkAccount(pre, plan.before) ?? null
  const after = checkAccount(post, plan.after)
  assert.ok(!pre || pre.versionContext.slot < metrics.slot)
  if (!error) {
    assert.equal(post.versionContext.slot, metrics.slot)
    assert.equal(post.versionContext.blockOffset, metrics.blockOffset)
  } else {
    assert.deepEqual(after, before)
    assert.equal(post.meta.balance, pre.meta.balance)
    assert.ok(post.versionContext.slot < metrics.slot ||
      (post.versionContext.slot === metrics.slot && post.versionContext.blockOffset === metrics.blockOffset))
  }
  const event = checkResult(result, plan.event, error)
  // Authorization is checked by program.c outside the WASM arithmetic engine.
  const wasmCode = error === 13 || error === 11 ? null : error
  if (wasmCode !== null) {
    const out = transition(before, tag, operand)
    assert.equal(out.code, wasmCode)
    assert.deepEqual(out.state, after.subarray(33))
  }
  return { ...metrics, id, label, tag, operand, wasmCode, event,
    beforeSlot: pre?.versionContext.slot ?? null, afterSlot: post.versionContext.slot,
    before: before && decodeState(before.subarray(33)), after: decodeState(after.subarray(33)),
    beforeHex: before?.toString('hex') ?? null, afterHex: after.toString('hex') }
}

export async function verify(id, signature, onReceipt) {
  const { target, readonly, error } = scenario(id)
  const { parsed, metrics, result } = await receipt(signature)
  assert.equal(metrics.program, program)
  assert.equal(metrics.payer, payer)
  onReceipt?.(metrics)
  console.log(json(metrics))
  if (!error) checkResult(result, expected(id).event)
  assert.equal(metrics.fee, 0n)
  assert.equal(parsed.requestedComputeUnits, 1000000)
  assert.equal(parsed.requestedMemoryUnits, 64)
  assert.equal(parsed.requestedStateUnits, 1)
  const rw = parsed.readWriteAccounts.map(p => p.toThruFmt())
  const ro = parsed.readOnlyAccounts.map(p => p.toThruFmt())
  assert.deepEqual(rw, readonly ? [] : [target])
  assert.deepEqual(ro, readonly ? [target] : [])
  const bytes = Buffer.from(parsed.instructionData)
  assert.deepEqual(bytes, instruction(id, bytes.subarray(15)))
  const pre = await snapshot(address, metrics.slot - 1n)
  const post = await snapshot(address, metrics.slot)
  if (target !== address) {
    assert.equal(await snapshot(target, metrics.slot - 1n), null)
    assert.equal(await snapshot(target, metrics.slot), null)
  }
  return { ...compare(id, pre, post, metrics, result), rw, ro, instructionHex: bytes.toString('hex') }
}

export async function prepare(id, dataOnly) {
  const { target, error } = scenario(id)
  assert.ok(!existsSync(file(id)), 'This step has already been verified')
  const a = await optionalAccount(payer)
  assert.equal(a?.meta.owner.toThruFmt(), EOA_PROGRAM_ID)
  assert.ok(a.meta.balance > 0n && !a.meta.flags.isDeleted && !a.meta.flags.isCompressed)
  const slot = (await query.getHeight({}, timeout)).finalized
  const before = expected(id).before
  const pinned = await snapshot(address, slot)
  checkAccount(pinned, before)
  if (before) {
    const prev = file(error ? '8' : String(Number(id) - 1))
    assert.ok(existsSync(prev), 'Run verify on the signature from the previous main step first')
    const row = JSON.parse(readFileSync(prev, 'utf8'))
    assert.equal(row.afterHex, before.toString('hex'))
    if (!error) assert.equal(row.slot, String(pinned.versionContext.slot))
  }
  await delay(600)
  const live = await optionalAccount(address)
  if (before) {
    assert.equal(live?.meta.owner.toThruFmt(), program)
    assert.deepEqual(Buffer.from(live.data.data), before)
    assert.equal(live.versionContext.slot, pinned.versionContext.slot, 'The account version changed')
    assert.equal(live.versionContext.blockOffset, pinned.versionContext.blockOffset)
  } else assert.equal(live, null)
  if (target !== address) assert.equal(await optionalAccount(target), null)
  if (dataOnly) {
    if (/^[2-8]$/.test(id)) return instruction(id)
    assert.equal(id, '1')
    await delay(1300)
    const { bytes } = await creationProof(address)
    const { locallyExecuted } = await query.getHeight({}, timeout)
    return instruction(id, freshProof(bytes, locallyExecuted))
  }
  console.log('Preview', id, scenario(id).label, 'trace-a', payer, 'balance', String(a.meta.balance))
  console.log(preview(id))
}

export function saveVerified(row) {
  mkdirSync(directory, { recursive: true })
  const body = json(row) + '\n'
  if (existsSync(file(row.id))) assert.equal(readFileSync(file(row.id), 'utf8'), body)
  else writeFileSync(file(row.id), body, { flag: 'wx' })
  console.log('Verified', row.id, row.before, '→', row.after, row.event)
}

if (import.meta.main) {
  // Keep Phase 2C's optional explicit public address, but only accept trace-a.
  const [mode, id = '1', ...args] = process.argv.slice(2)
  const dataOnly = mode === 'init-data' && process.argv.length === 3
  scenario(id)
  if (args[0] === payer) args.shift()
  assert.ok(dataOnly || (process.argv.length >= 4 && mode === 'prepare' && !args.length) || (mode === 'verify' && args.length === 1),
    'prepare STEP or verify STEP ts…')
  await installed()
  if (dataOnly) console.log((await prepare(id, true)).toString('hex'))
  else if (mode === 'prepare') await prepare(id, false)
  else saveVerified(await verify(id, args[0]))
}
