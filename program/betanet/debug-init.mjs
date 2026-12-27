// Read-only replay of one finalized Betanet receipt. No CLI, wallet or transaction construction.
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { describeSyscallError, Pubkey } from '@thru/sdk'
import { createThruClient, isValidThruApiKey } from '@thru/sdk/client'
import { encodeSignature } from '@thru/sdk/helpers'

export const failedSignature = 'tsVBsCrTASuj4pTMMpgtN7-i3rOYOxzsMeMLJB98AijhcQoyc05nbEqFeP-R889sxgM-9tAuMVrbO5IYOMg9UHBx3C'
const baseUrl = 'https://rpc.betanet.thru.org'
const target = 'taY3Tybs8MNSsHfJ1HNvLmz_0Vy7bCTHxzgudcueMDDh3V'

// CLI v0.5.7 debug/resolve.rs trace format. Match the exact return sequence by
// relative PC so both VM offsets and linked addresses work. a0 is overwritten
// by li a0,15 immediately after the caller's bnez. Never infer it from halt.
export function createReturn(trace) {
  const lines = []
  for (const line of trace.split('\n')) {
    const m = line.match(/\[\d+\]\[\d+\]\([\da-f]+\)\s+([\da-f]+):\s+([\da-f]+)\s+/i)
    if (m) lines.push({ pc: parseInt(m[1], 16), op: parseInt(m[2], 16), line })
  }
  const ops = [0x73, 0x60a6, 0x6406, 0x74e2, 0x6161, 0x8082, 0xe149, 0x453d]
  const offsets = [0, 4, 6, 8, 10, 12, 0x2a8 - 0xe20, 0x32a - 0xe20]
  const index = lines.findIndex(({ pc, op }, i) => op === 0x73 && ops.every((expected, j) =>
    lines[i+j]?.op === expected && lines[i+j].pc === pc + offsets[j]))
  if (index < 0) return null
  const branch = lines[index + 6].line
  const match = branch.match(/\ba0\(10\):\s*(?:0x([0-9a-f]{1,16})\b|([0-9a-f]{16})\b|(-\d+)\b)/i)
  if (!match) return null
  const code = BigInt.asIntN(64, BigInt(match[3] ?? ('0x' + (match[1] ?? match[2]))))
  if (code === 0n) return null
  return { code: code.toString(), name: describeSyscallError(code)?.name ?? 'UNKNOWN' }
}

export async function replay(client, timeoutMs) {
  const response = await client.debug.reExecute(failedSignature, { signal: AbortSignal.timeout(timeoutMs) })
  const tx = response.transaction
  if (encodeSignature(tx.signature.value) !== failedSignature || tx.slot !== 12475134n ||
      Pubkey.from(tx.header.programPubkey.value).toThruFmt() !== target ||
      tx.executionResult?.vmError !== -765 || tx.executionResult.userErrorCode !== 15n ||
      BigInt.asIntN(64, tx.executionResult.executionResult) !== -4n ||
      !response.trace?.trim()) throw new Error('invalid replay')
  return response.trace
}

async function main() {
  const key = process.env.THRU_API_KEY?.trim()
  if (!isValidThruApiKey(key)) {
    console.error('Geçerli THRU_API_KEY gerekli. İstek yapılmadı.')
    process.exitCode = 2
    return
  }
  const seconds = Number(process.argv[2] ?? 180)
  if (!Number.isInteger(seconds) || seconds < 1 || seconds > 900 || process.argv.length > 3) {
    console.error('Süre saniye olarak 1–900 aralığında olmalı.')
    process.exitCode = 2
    return
  }
  const timeoutMs = seconds * 1000
  const client = createThruClient({ baseUrl, apiKey: key, callOptions: { timeoutMs } })
  const trace = await replay(client, timeoutMs)
  if (trace.includes(key)) throw new Error('unsafe response')
  const root = fileURLToPath(new URL('../build/betanet/', import.meta.url))
  mkdirSync(root, { recursive: true })
  const file = join(mkdtempSync(join(root, 'init-debug-')), 'initialize.trace')
  writeFileSync(file, trace, { flag: 'wx', mode: 0o600 })
  console.log('İz dosyası', file)
  const result = createReturn(trace)
  if (result) console.log('account_create dönüşü', result.code, result.name)
  else console.log('Dönüş kodu otomatik ayrıştırılamadı. İzde account_create sonrası a0 (x10) incelenmeli.')
}

if (import.meta.main) {
  main().catch(error => {
    // Never print raw SDK errors, headers, environment or the response body.
    const code = Number.isInteger(error?.code) ? error.code : undefined
    console.error('İz alınamadı.', code === 4 ? 'RPC zaman aşımı' : code === 8 ? 'RPC kotası' :
      code === 16 || code === 7 ? 'RPC erişimi reddedildi' : 'Yanıt veya dosya hatası', code ?? '')
    process.exitCode = 1
  })
}
