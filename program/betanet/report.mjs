// Regenerate the report from finalized RPC data. Saved files supply only signatures.
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'
import { MULTICALL_PROGRAM_ADDRESS } from '@thru/sdk'
import { abi, abiMeta, chainId, meta, program, rpc, seed } from './network.mjs'
import { address, authority, expected, ids, payer, scenario, wasm, wasmHash } from './plan.mjs'
import { directory, file, installed, json, receipt, snapshot, verify } from './integration.mjs'
import { diagnose } from './diagnose-init.mjs'

const installSignature = 'tsmz1vX7amJwEniRZvQLiBPRejVk9iw1YGR2eiwFfcyjiiXuy7GVufaIb5H0E2-MF9D9Sv7ktF3qBf2okTvzzKDh3d'
async function deployment() {
  const { parsed, metrics: m } = await receipt(installSignature)
  assert.equal(m.program, MULTICALL_PROGRAM_ADDRESS)
  assert.equal(m.payer, authority)
  assert.deepEqual([m.vmError, m.executionResult, m.userErrorCode], [0, 0n, 0n])
  assert.deepEqual(new Set(parsed.readWriteAccounts.map(k => k.toThruFmt())), new Set([program, meta, abi, abiMeta]))
  for (const target of [program, abi]) {
    assert.equal(await snapshot(target, m.slot - 1n), null)
    const { versionContext } = await snapshot(target, m.slot)
    assert.equal(versionContext.slot, m.slot)
    assert.equal(versionContext.blockOffset, m.blockOffset)
  }
  return m
}

function browser(rows) {
  const vectors = ids.slice(0, 8).map(id => {
    const { tag, operand, label } = scenario(id)
    const { before, after, event } = expected(id)
    return { id, tag, operand, label, wasmCode: 0, beforeHex: before?.toString('hex'),
      afterHex: after.toString('hex'), event: { hex: event.toString('hex') } }
  })
  // Only validated numeric fields and public bytes, no credentials or network access.
  const data = json([...vectors, ...rows]).replaceAll('<', '\\u003c')
  return `<!doctype html><html lang="en"><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline' 'wasm-unsafe-eval'">
<title>Thru Trace · WASM</title>
<style>body{font:17px system-ui;background:#10192b;color:#f4f7fa;margin:5%}pre{line-height:1.65;color:#87ebcf;white-space:pre-wrap}small{overflow-wrap:anywhere}</style>
<h1>Thru Trace · Browser WASM comparison</h1>
<p>Betanet · Chain ${chainId} · Verified main transactions ${rows.filter(r => !r.vmError).length}/8</p>
<small>WASM SHA-256 · ${wasmHash}</small>
<pre id="results">Starting…</pre>
<script>
const output = document.getElementById('results')
try {
  const bytes = Uint8Array.from(atob('${wasm.toString('base64')}'), c => c.charCodeAt(0))
  const module = new WebAssembly.Module(bytes)
  const lines = []
  for (const row of ${data}) {
    if (row.wasmCode === null) {
      lines.push(row.id+' · Authorization checks are outside the scope of WASM')
      continue
    }
    const {memory, trace_step, __heap_base} = new WebAssembly.Instance(module).exports
    const p = __heap_base.value
    if (memory.buffer.byteLength < p + 25) memory.grow(1)
    const state = new Uint8Array(memory.buffer, p, 25)
    state.fill(0)
    if (row.beforeHex) state.set(row.beforeHex.slice(66).match(/../g).map(x => parseInt(x,16)))
    const code = trace_step(p, 25, row.tag, BigInt(row.operand))
    const hex = Array.from(state, n => n.toString(16).padStart(2,'0')).join('')
    if (code !== row.wasmCode || hex !== row.afterHex.slice(66) || (row.event && hex !== row.event.hex.slice(24)))
      throw new Error(row.id + ' did not match')
    const view = new DataView(memory.buffer,p,25)
    lines.push((row.signature ? 'On-chain · slot '+row.slot : 'Offline')+' · '+row.id+' '+row.label+
      ' → '+view.getBigUint64(9,true)+' · counter '+view.getBigUint64(17,true)+' · code '+code+' · matched')
  }
  output.textContent = lines.join('\\n')
} catch (e) { output.textContent = 'ERROR · '+e.message }
</script></html>`
}

const stateText = s => s ? s.value + '/' + s.count : 'absent'
const link = r => '[' + r.signature + '](' + r.explorer + ')'
const codes = r => [r.vmError, r.executionResult, r.userErrorCode].join('/')
export function markdown(d, rows, failure) {
  const main = rows.filter(r => !r.vmError)
  const count = main.length
  const totals = selected => selected.reduce((s, r) => ({
    cu: s.cu + r.consumedComputeUnits, fee: s.fee + r.fee,
  }), { cu: 0, fee: 0n })
  const all = totals(main)
  const remaining = totals(main.slice(1))
  const lines = [
    '# Thru Trace · Phase 2D results', '',
    'RPC verification ' + new Date().toISOString() + ' · ' + rpc + ' · chain ' + chainId + ' · ' + seed, '',
    '**Successful main steps ' + count + '/8. Additional failure checks ' + (rows.length - count) + '/5.** ' +
    'Counts include only saved signatures verified again via RPC.', '',
    '- Program `' + program + '` and ABI `' + abi + '` matched the local bytes.',
    '- Deployment authority `' + authority + '`.',
    '- Test fee payer `' + payer + '` and state account `' + address + '`.',
    '- WASM SHA-256 `' + wasmHash + '`.', '',
    '## Deployment evidence', '',
    'Multicall ' + link(d) + ' created the program and ABI. Slot ' + d.slot + ', block offset ' + d.blockOffset +
    ', usage ' + d.consumedComputeUnits + ' CU, fee ' + d.fee + ' raw units, VM error/result/user error ' + codes(d) +
    '. This transaction is excluded from the eight tests.', '',
    '## First Initialize(9) attempt · failed', '',
    link(failure) + ' · slot/offset ' + failure.slot + '/' + failure.blockOffset +
    ' · VM error/result (i64)/user error ' + [failure.vmError, failure.executionSigned, failure.userErrorCode].join('/') +
    ' · CU/MU/SU ' + [failure.consumedComputeUnits, failure.consumedMemoryUnits, failure.consumedStateUnits].join('/') +
    ' · fee ' + failure.fee + ' · events ' + failure.eventsCount + '.', '',
    'Account absent → absent. Fee payer nonce ' + failure.nonce + ' → ' + failure.nonceAfter +
    '. Proof slot ' + failure.proofSlot + ', age at execution ' + failure.ageAtExecution +
    ' slots. [Failure analysis and read-only trace command](initialize-failure.md).', '',
    '## Integration', '',
    ...(count ? ['**Last verified state** · value ' + main.at(-1).after.value +
      ', counter ' + main.at(-1).after.count + '. The successful main transactions used ' + all.cu +
      ' CU and cost ' + all.fee + ' raw units in fees. At each step, the account and the single event matched the WASM output.', ''] : []),
    ...(count === 8 ? ['**Steps 2–8 complete.** The seven transactions used ' + remaining.cu +
      ' CU and cost ' + remaining.fee + ' raw units in fees. These totals exclude deployment and the first failed attempt.', ''] : []),
    'State is shown as value/counter. CU, MU and SU show consumption. The fee is the raw amount in the transaction header. ' +
    'Results list the VM error, execution result and user error in that order. Only finalized transactions have measurements.', '',
    '| Step | Call | Expected value/counter or error | Observed transition | Slot/offset | CU/MU/SU | Fee | Result | Event | Signature and Thru Scan |',
    '|---|---|---|---|---|---|---|---|---|---|',
  ]
  for (const id of ids) {
    const s = scenario(id)
    const row = rows.find(r => r.id === id)
    const { after } = expected(id)
    const goal = s.error ? 'revert ' + s.error : after.readBigUInt64LE(42) + '/' + after.readBigUInt64LE(50)
    const cells = row ? [
      stateText(row.before) + ' → ' + stateText(row.after), row.slot + '/' + row.blockOffset,
      [row.consumedComputeUnits, row.consumedMemoryUnits, row.consumedStateUnits].join('/'),
      row.fee, codes(row), row.event ? row.event.operation + ' · ' + stateText(row.event) : '0', link(row),
    ] : [id === '1' ? 'First attempt failed' : 'Pending', '—', '—', '—', '—', '—', '—']
    lines.push('| ' + [id, s.label, goal, ...cells].join(' | ') + ' |')
  }
  lines.push('', 'The last five rows are optional. For each failure, the verifier checks that the account stayed unchanged and no events were emitted. ' +
    'Confirming rollback after a write requires an execution trace. That evidence is still missing.', '',
    'The verifier runs WASM in Node.js. To compare results, open the generated file ' +
    '`program/build/betanet/browser.html` in a browser. Offline rows show local results only. ' +
    '[Run and reproduce the tests](live-integration.md).', '')
  return lines.join('\n')
}

export async function generateReport() {
  await installed()
  const d = await deployment()
  await delay(1300)
  const failure = await diagnose()
  const rows = []
  for (const id of ids) {
    if (!existsSync(file(id))) continue
    await delay(1300)
    const { signature } = JSON.parse(readFileSync(file(id), 'utf8'))
    const row = await verify(id, signature)
    const previous = rows.at(-1)
    if (!row.vmError) {
      assert.equal(Number(id), rows.length + 1, 'Missing previous step')
      assert.equal(row.beforeHex, previous?.afterHex ?? null)
      assert.equal(row.beforeSlot, previous?.slot ?? null)
      assert.ok(row.slot > (previous?.slot ?? d.slot))
    } else {
      assert.ok(rows.length >= 8 && row.slot > rows[7].slot)
      assert.equal(row.beforeHex, rows[7].afterHex)
    }
    assert.ok(!rows.some(r => r.signature === signature))
    rows.push(row)
  }
  mkdirSync(directory, { recursive: true })
  writeFileSync(new URL('browser.html', directory), browser(rows))
  writeFileSync(new URL('../../docs/betanet-results.md', import.meta.url), markdown(d, rows, failure))
  console.log('Updated docs/betanet-results.md and program/build/betanet/browser.html.')
  return rows
}

if (import.meta.main) await generateReport()
