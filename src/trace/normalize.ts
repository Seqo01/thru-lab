import {
  Transaction,
  TOKEN_PROGRAM_ADDRESS,
  MULTICALL_PROGRAM_ADDRESS,
  PASSKEY_MANAGER_PROGRAM_ADDRESS,
  MANAGER_PROGRAM_ADDRESS,
  CORE_MANAGER_PROGRAM_ADDRESS,
  NOOP_PROGRAM_ADDRESS,
  UPLOADER_PROGRAM_ADDRESS,
  ABI_MANAGER_PROGRAM_ADDRESS,
  COMPRESSION_PROGRAM_ADDRESS,
  EOA_PROGRAM_ID,
} from '@thru/sdk'
import { decodeSignature, encodeSignature, encodeAddress } from '@thru/sdk/helpers'
import { TransactionVmError, type Transaction as RpcTransaction } from '@thru/sdk/proto'

const programs = new Map<string, string>([
  [TOKEN_PROGRAM_ADDRESS, 'Token Program'],
  [MULTICALL_PROGRAM_ADDRESS, 'Multicall'],
  [PASSKEY_MANAGER_PROGRAM_ADDRESS, 'Passkey Manager'],
  [MANAGER_PROGRAM_ADDRESS, 'Manager'],
  [CORE_MANAGER_PROGRAM_ADDRESS, 'Core Manager'],
  [NOOP_PROGRAM_ADDRESS, 'No-op'],
  [UPLOADER_PROGRAM_ADDRESS, 'Uploader'],
  [ABI_MANAGER_PROGRAM_ADDRESS, 'ABI Manager'],
  [COMPRESSION_PROGRAM_ADDRESS, 'Compression'],
  [EOA_PROGRAM_ID, 'EOA'],
])

export function signatureBytes(input: string) {
  const value = input.trim()
  if (/^ts[A-Za-z0-9_-]{88}$/.test(value)) {
    try {
      const bytes = decodeSignature(value)
      if (bytes.length === 64 && encodeSignature(bytes) === value) return bytes
    } catch {
      /* malformed or bad checksum */
    }
  }
  throw new Error('Enter a complete Thru transaction signature starting with ts.')
}

export const hex = (bytes: Uint8Array) =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
export const debugJson = (raw: unknown) =>
  JSON.stringify(
    raw,
    (_, value) =>
      typeof value === 'bigint'
        ? value.toString()
        : value instanceof Uint8Array
          ? '0x' + hex(value)
          : value,
    2,
  )

export function blockTime(time?: { seconds: bigint; nanos: number }) {
  if (!time) return
  const date = new Date(Number(time.seconds * 1000n))
  if (Number.isNaN(date.valueOf())) return
  return date.toISOString().replace('.000Z', '.' + String(time.nanos).padStart(9, '0') + 'Z')
}

export function summarize(tx: RpcTransaction) {
  if (!tx.signature?.value.length) throw new Error('The RPC response omitted the signature.')
  const program = tx.header?.programPubkey && encodeAddress(tx.header.programPubkey.value)
  const vm = tx.executionResult?.vmError
  return {
    signature: encodeSignature(tx.signature.value),
    slot: tx.slot,
    program,
    programName: programs.get(program ?? ''),
    status:
      vm === undefined
        ? undefined
        : vm === TransactionVmError.TRANSACTION_VM_EXECUTE_SUCCESS
          ? 'VM success'
          : 'VM error',
  }
}

export function normalize(tx: RpcTransaction) {
  const header = tx.header
  const result = tx.executionResult
  let instruction: Uint8Array | undefined
  let parsed: Transaction | undefined
  if (header && tx.body?.length) {
    try {
      parsed = Transaction.fromProto(tx)
      if (parsed.instructionData?.length === header.instructionDataSize)
        instruction = parsed.instructionData
    } catch {
      /* Keep the original body and execution metadata even for an unknown wire format. */
    }
  }
  const writable = result?.readwriteAccounts.length
    ? result.readwriteAccounts.map((k) => encodeAddress(k.value))
    : parsed?.readWriteAccounts.map((k) => k.toThruFmt())
  const readonly = result?.readonlyAccounts.length
    ? result.readonlyAccounts.map((k) => encodeAddress(k.value))
    : parsed?.readOnlyAccounts.map((k) => k.toThruFmt())
  const writableCount = header?.readwriteAccountsCount ?? writable?.length
  const accounts = [
    ...(writable ?? []).map((address, i) => ({ index: 2 + i, address, access: 'Writable' })),
    ...(readonly ?? []).map((address, i) => ({
      index: writableCount === undefined ? undefined : 2 + writableCount + i,
      address,
      access: 'Read-only',
    })),
  ]
  return {
    ...summarize(tx),
    feePayer: header?.feePayerPubkey && encodeAddress(header.feePayerPubkey.value),
    fee: header?.fee,
    requested: header?.requestedComputeUnits,
    consumed: result?.consumedComputeUnits,
    vmError: result && (TransactionVmError[result.vmError] ?? String(result.vmError)),
    exit: result?.executionResult,
    userError: result?.userErrorCode,
    writableCount,
    readonlyCount: header?.readonlyAccountsCount ?? readonly?.length,
    accounts,
    instruction: instruction && hex(instruction),
    instructionSize: header?.instructionDataSize,
    eventCount: result?.eventsCount,
    events: result?.events.map((event) => ({
      id: event.eventId,
      call: event.callIdx,
      index: event.programIdx,
      program: event.program && encodeAddress(event.program.value),
      payload: hex(event.payload),
    })),
  }
}
export type Summary = ReturnType<typeof summarize>
export type Detail = ReturnType<typeof normalize>
