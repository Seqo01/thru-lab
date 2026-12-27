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
  return `<!doctype html><html lang="tr"><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline' 'wasm-unsafe-eval'">
<title>Thru Trace · WASM</title>
<style>body{font:17px system-ui;background:#10192b;color:#f4f7fa;margin:5%}pre{line-height:1.65;color:#87ebcf;white-space:pre-wrap}small{overflow-wrap:anywhere}</style>
<h1>Thru Trace · Tarayıcı WASM karşılaştırması</h1>
<p>Betanet · Zincir ${chainId} · Doğrulanmış ana işlem sayısı ${rows.filter(r => !r.vmError).length}/8</p>
<small>WASM SHA-256 · ${wasmHash}</small>
<pre id="results">Başlatılıyor…</pre>
<script>
const output = document.getElementById('results')
try {
  const bytes = Uint8Array.from(atob('${wasm.toString('base64')}'), c => c.charCodeAt(0))
  const module = new WebAssembly.Module(bytes)
  const lines = []
  for (const row of ${data}) {
    if (row.wasmCode === null) {
      lines.push(row.id+' · Yetki denetimi WASM kapsamı dışında')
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
      throw new Error(row.id + ' uyuşmadı')
    const view = new DataView(memory.buffer,p,25)
    lines.push((row.signature ? 'Zincir · slot '+row.slot : 'Çevrimdışı')+' · '+row.id+' '+row.label+
      ' → '+view.getBigUint64(9,true)+' · sayaç '+view.getBigUint64(17,true)+' · kod '+code+' · eşleşti')
  }
  output.textContent = lines.join('\\n')
} catch (e) { output.textContent = 'HATA · '+e.message }
</script></html>`
}

const stateText = s => s ? s.value + '/' + s.count : 'yok'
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
    '# Thru Trace · Faz 2D sonuçları', '',
    'RPC doğrulaması ' + new Date().toISOString() + ' · ' + rpc + ' · zincir ' + chainId + ' · ' + seed, '',
    '**Başarılı ana adımlar ' + count + '/8. Ek hata kontrolleri ' + (rows.length - count) + '/5.** ' +
    'Sayılar yalnızca kaydedilmiş ve RPC’den yeniden doğrulanmış imzaları kapsar.', '',
    '- Program `' + program + '` ve ABI `' + abi + '` yerel baytlarla eşleşti.',
    '- Dağıtım yetkilisi `' + authority + '`.',
    '- Test ödeyeni `' + payer + '` ve durum hesabı `' + address + '`.',
    '- WASM SHA-256 `' + wasmHash + '`.', '',
    '## Dağıtım kanıtı', '',
    'Multicall ' + link(d) + ' programı ve ABI’yi oluşturdu. Slot ' + d.slot + ', blok ofseti ' + d.blockOffset +
    ', tüketim ' + d.consumedComputeUnits + ' CU, ücret ' + d.fee + ' ham birim, VM/sonuç/kullanıcı ' + codes(d) +
    '. Bu işlem sekiz teste dahil değildir.', '',
    '## İlk Initialize(9) denemesi · başarısız', '',
    link(failure) + ' · slot/ofset ' + failure.slot + '/' + failure.blockOffset +
    ' · VM/sonuç (i64)/kullanıcı ' + [failure.vmError, failure.executionSigned, failure.userErrorCode].join('/') +
    ' · CU/MU/SU ' + [failure.consumedComputeUnits, failure.consumedMemoryUnits, failure.consumedStateUnits].join('/') +
    ' · ücret ' + failure.fee + ' · olay ' + failure.eventsCount + '.', '',
    'Hesap yok → yok. Ödeyen nonce ' + failure.nonce + ' → ' + failure.nonceAfter +
    '. Kanıt slotu ' + failure.proofSlot + ', yürütmede yaşı ' + failure.ageAtExecution +
    ' slot. [Hata incelemesi ve salt okunur iz komutu](initialize-failure.md).', '',
    '## Entegrasyon', '',
    ...(count ? ['**Son doğrulanan durum** · değer ' + main.at(-1).after.value +
      ', sayaç ' + main.at(-1).after.count + '. Başarılı ana işlemler toplamı ' + all.cu +
      ' CU ve ' + all.fee + ' ham birim ücret. Her adımda hesap ve tek olay WASM ile eşleşti.', ''] : []),
    ...(count === 8 ? ['**2–8. adımlar tamamlandı.** Yedi işlemin toplamı ' + remaining.cu +
      ' CU ve ' + remaining.fee + ' ham birim ücret. Dağıtım ve ilk başarısız deneme bu toplamlara dahil değildir.', ''] : []),
    'Durum sütununda değer/sayaç gösterilir. CU, MU ve SU tüketilen birimlerdir. Ücret işlem başlığındaki ham tutardır. ' +
    'Sonuç sırası VM hatası, yürütme sonucu ve kullanıcı hatasıdır. Yalnızca kesinleşmiş işlemler ölçüm içerir.', '',
    '| Adım | Çağrı | Beklenen değer/sayaç veya hata | Ölçülen geçiş | Slot/ofset | CU/MU/SU | Ücret | Sonuç | Olay | İmza ve Thru Scan |',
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
    ] : [id === '1' ? 'İlk deneme başarısız' : 'Bekliyor', '—', '—', '—', '—', '—', '—']
    lines.push('| ' + [id, s.label, goal, ...cells].join(' | ') + ' |')
  }
  lines.push('', 'Son beş satır isteğe bağlıdır. Hata sonucu değişmeyen hesap ve sıfır olay denetlenir. ' +
    'Yazma sonrası geri alma için yürütme izi gerekir. Bu kanıt henüz yok.', '',
    'Node WASM denetimi doğrulayıcının parçasıdır. Gerçek tarayıcı karşılaştırması için oluşturulan ' +
    '`program/build/betanet/browser.html` dosyasını açın. Çevrimdışı satırlar zincir ölçümü değildir. ' +
    '[Uygulama ve tekrar adımları](live-integration.md).', '')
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
      assert.equal(Number(id), rows.length + 1, 'Önceki adım eksik')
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
  console.log('docs/betanet-results.md ve program/build/betanet/browser.html güncellendi.')
  return rows
}

if (import.meta.main) await generateReport()
