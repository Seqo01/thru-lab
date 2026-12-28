import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'
import { createThruClient } from '@thru/sdk/client'
import { StateProofType } from '@thru/sdk/proto'
import { inspectProgramDeployment, validateABI, validateProgramImage } from '@thru/programs/deploy'
import { deriveManagedProgramAddresses } from '@thru/programs/manager'
import { deriveOfficialABIAddresses } from '@thru/programs/abi-manager'
import { deriveUploadAddresses } from '@thru/programs/uploader'

export const rpc = 'https://rpc.betanet.thru.org'
export const chainId = 2
// Public program identifier. The CLI derives the official ABI from this program.
export const seed = 'trace-phase2c-betanet-v1'
export const { programAccountAddress: program, programMetaAccountAddress: meta } =
  deriveManagedProgramAddresses(seed, false)
export const { abiAccountAddress: abi, abiMetaAccountAddress: abiMeta } =
  deriveOfficialABIAddresses(program, false)
const digest = bytes => createHash('sha256').update(bytes).digest('hex')

export function uploads() {
  return ['temporary', 'abi_temp'].map(suffix => {
    const name = seed + '_' + suffix
    const temporary = Buffer.byteLength(name) <= 32 ? name : digest(name).slice(0, 32)
    const { metaAccountAddress, bufferAccountAddress } = deriveUploadAddresses(temporary)
    return { temporary, metaAccountAddress, bufferAccountAddress }
  })
}

export async function artifacts() {
  const image = readFileSync(new URL('../build/thruvm/bin/thru_trace_c.bin', import.meta.url))
  const yaml = readFileSync(new URL('../trace.abi.yaml', import.meta.url))
  assert.equal(digest(image), '723b9159f3a5a9c0a07bce4674adaf1d1a5bfba6f5fca06383a737f809886cf1')
  assert.equal(digest(yaml), '9c329d3526cb4e28a055fd80b31db2b4d8b62fcffaa3f6ab4ca93af43228559e')
  validateProgramImage(image)
  await validateABI(yaml)
  return { expectedProgramBytes: image, expectedABIBytes: yaml }
}

// Server-side SDK only. Never include environment data in evidence or previews.
export const client = createThruClient({ baseUrl: rpc, apiKey: process.env.THRU_API_KEY || undefined })
export const query = client.ctx.query
// Raw ctx.query methods require the same default headers as the SDK wrappers.
export const timeout = { ...client.ctx.callOptions, timeoutMs: 15000 }

export async function identity() {
  const info = await query.getChainInfo({}, timeout)
  assert.equal(info.chainId, chainId, 'Unexpected chain ID')
  return info.chainId
}

export async function inspect(files) {
  // Four account reads together cost 8 of the anonymous 10 units/s.
  await delay(1300)
  const result = await inspectProgramDeployment({
    client, seed, manager: 'public', ephemeral: false, inspectABI: true, ...files,
  })
  assert.equal(result.programAccountAddress, program)
  assert.equal(result.programMetaAccountAddress, meta)
  assert.equal(result.abiAccountAddress, abi)
  assert.equal(result.abiMetaAccountAddress, abiMeta)
  await delay(1300)
  return result
}

export async function creationProof(address, targetSlot) {
  const { proof, slot } = await client.proofs.generate({ address, proofType: StateProofType.CREATING, targetSlot })
  const bytes = Buffer.from(proof)
  assert.equal(checkProofShape(bytes), slot, 'The RPC slot and proof slot differ')
  if (targetSlot !== undefined) assert.equal(slot, targetSlot)
  return { bytes, slot }
}

export function checkProofShape(bytes) {
  assert.ok(Buffer.isBuffer(bytes))
  assert.ok(bytes.length >= 104)
  assert.equal(bytes.readBigUInt64LE() >> 62n, 2n)
  const siblings = bytes.subarray(8, 40).reduce((count, b) => count + b.toString(2).replaceAll('0', '').length, 0)
  assert.equal(bytes.length, 104 + 32 * siblings)
  return bytes.readBigUInt64LE() & ((1n << 62n) - 1n)
}

// Conservative client limit, not a claim about the validator's acceptance window.
export function freshProof(bytes, height) {
  const age = height - checkProofShape(bytes)
  assert.ok(age >= 0n && age <= 32n, 'The proof is stale or from a future slot. Fetch a new proof before submitting.')
  return bytes
}

export async function optionalAccount(address) {
  try {
    return await client.accounts.get(address)
  } catch (error) {
    if (error.code === 5) return null // gRPC NOT_FOUND only
    throw error
  }
}
