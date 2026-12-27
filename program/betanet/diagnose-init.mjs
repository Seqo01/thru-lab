// Read-only reconstruction of the first Initialize failure, independent of a later retry.
import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import { describeExecutionResult, Pubkey, verifyWithDomain } from '@thru/sdk'
import { reflectInstruction } from '@thru/sdk/abi'
import { decodeSignature } from '@thru/sdk/helpers'
import { failedSignature } from './debug-init.mjs'
import { address, instruction, payer } from './plan.mjs'
import { artifacts, checkProofShape, creationProof, identity, optionalAccount, program, query, timeout } from './network.mjs'
import { json, receipt, snapshot } from './integration.mjs'

export async function diagnose() {
  await identity()
  const { expectedABIBytes } = await artifacts()
  const { wire, metrics: m, parsed, result } = await receipt(failedSignature)
  assert.equal(m.slot, 12475134n)
  assert.equal(m.program, program)
  assert.equal(m.payer, payer)
  assert.deepEqual([m.vmError, m.userErrorCode, m.eventsCount, result.errorProgramAccIdx], [-765, 15n, 0, 1])
  assert.equal(describeExecutionResult(m.executionResult).name, 'SIGFAULT')
  const signature = decodeSignature(failedSignature)
  assert.deepEqual(wire.subarray(-64), Buffer.from(signature))
  assert.ok(await verifyWithDomain(signature, wire.subarray(0, -64), Pubkey.from(payer).toBytes()))
  assert.deepEqual(parsed.readWriteAccounts.map(k => k.toThruFmt()), [address])
  assert.deepEqual(parsed.readOnlyAccounts, [])
  assert.deepEqual(result.readwriteAccounts.map(k => Pubkey.from(k.value).toThruFmt()), [address])
  assert.deepEqual(result.readonlyAccounts, [])
  const bytes = Buffer.from(parsed.instructionData)
  const fields = node => Object.fromEntries(node.value.fields)
  const abi = await reflectInstruction(expectedABIBytes.toString('utf8'), { type: 'hex', value: bytes.toString('hex') })
  const payload = fields(abi).payload.value
  assert.equal(payload.variant_name, 'initialize')
  const args = fields(payload.variant_value.value.value)
  assert.deepEqual([args.account_index, args.initial, args.proof_size].map(x => x.value.value), [2, 9, 104])
  const proofSlot = checkProofShape(bytes.subarray(15))
  await delay(1400)
  const historical = await creationProof(address, proofSlot)
  assert.deepEqual(bytes, instruction(1, historical.bytes))
  await delay(1400)
  const { stateRoots } = await query.getStateRoots({ slot: m.slot }, timeout)
  assert.equal(stateRoots.at(-1).slot, m.slot)
  await delay(1400)
  assert.equal(await snapshot(address, m.slot - 1n), null)
  assert.equal(await snapshot(address, m.slot), null)
  const pre = await snapshot(payer, m.slot - 1n)
  const post = await snapshot(payer, m.slot)
  assert.equal(post.versionContext.slot, m.slot)
  assert.equal(post.versionContext.blockOffset, m.blockOffset)
  assert.equal(pre.meta.nonce, m.nonce)
  assert.equal(post.meta.nonce, m.nonce + 1n)
  assert.equal(pre.meta.balance - post.meta.balance, m.fee)
  return { ...m, executionSigned: BigInt.asIntN(64, m.executionResult), account: address,
    signatureVerified: true, instructionHex: bytes.toString('hex'), historicalProofMatches: true,
    proofSlot, startSlot: parsed.startSlot, expiryAfter: parsed.expiryAfter, ageAtStart: parsed.startSlot - proofSlot,
    ageAtExecution: m.slot - proofSlot, firstRoot: stateRoots[0].slot, lastRoot: stateRoots.at(-1).slot,
    inReplayRoots: stateRoots.some(root => root.slot === proofSlot),
    beforeExists: false, afterExists: false, existsNow: !!(await optionalAccount(address)),
    balanceBefore: pre.meta.balance, balanceAfter: post.meta.balance, nonceAfter: post.meta.nonce }
}

if (import.meta.main) console.log(json(await diagnose()))
