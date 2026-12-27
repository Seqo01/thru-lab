// Run against the static loopback server. Playwright is test-only.
import assert from 'node:assert/strict'
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs'
import { cpus } from 'node:os'
import { brotliCompressSync } from 'node:zlib'
const { firefox, chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright-core')
const name = process.argv[2] || 'firefox'
const dir = new URL('./evidence/' + name + '/', import.meta.url)
const browser =
  name === 'firefox'
    ? await firefox.launch({ headless: !process.env.DISPLAY })
    : await chromium.launch({ chromiumSandbox: true, executablePath: process.env.CHROMIUM_BIN })
const url = 'http://127.0.0.1:' + (process.env.PORT || 4194) + '/'
const page = await browser.newPage({ viewport: { width: 1360, height: 910 } })
page.setDefaultTimeout(8500)
const requests = [],
  errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('request', (r) => requests.push({ url: r.url(), method: r.method() }))
async function bench() {
  return page.evaluate(async () => {
    const client = await import('./client.mjs')
    const t = performance.now()
    const files = await client.sources()
    const runtime = await client.load()
    const ms = performance.now() - t
    const base = await client.build(runtime, files, client.originalLine(files))
    const result = await client.execute(runtime, base.bytes, true, true)
    const edited = await client.build(runtime, files, document.getElementById('body').value)
    const changed = await client.execute(runtime, edited.bytes)
    return {
      asset: runtime.asset,
      loadWithFixturesMs: ms,
      compilerMs: base.ms,
      compileWorkerMs: base.wall,
      editedCompilerMs: edited.ms,
      editedCompileWorkerMs: edited.wall,
      editedSingleStepMs: changed.ms,
      editedRunWorkerMs: changed.wall,
      batch10000Ms: result.batchMs,
      workflowMs: performance.now() - t,
      compilerMemory: base.memory,
      programMemory: result.memory,
      programBytes: base.bytes.length,
      checks: result.checks,
      original: result.value,
      edited: changed.value,
    }
  })
}
async function screen(which) {
  await page.mouse.move(0, 0)
  await page.screenshot({ path: new URL(which + '.png', dir).pathname, fullPage: true })
}
async function submit(preset) {
  if (preset) await page.click('#' + preset)
  await page.click('#run')
  await page.waitForSelector('#run:enabled')
}
try {
  mkdirSync(dir, { recursive: true })
  await page.goto(url)
  assert.ok(!requests.some((r) => /cc\.wasm|compiler\.mjs|sources\.json|wasi\.mjs/.test(r.url)))
  const cold = await bench()
  assert.deepEqual([cold.original, cold.edited], ['12', '15'])
  assert.equal(cold.checks.matches.length, 8)
  assert.equal(cold.checks.calls, 225)
  const samples = []
  for (let i = 0; i < 9; i++) {
    await page.reload()
    const { checks, original, edited, ...sample } = await bench()
    assert.equal(checks.matches.length, 8)
    assert.equal(checks.calls, 225)
    assert.deepEqual([original, edited], ['12', '15'])
    samples.push(sample)
  }
  const median = Object.fromEntries(
    Object.keys(samples[0])
      .filter((k) => k.endsWith('Ms'))
      .map((key) => [key, samples.map((r) => r[key]).sort((a, b) => a - b)[4]]),
  )
  const cacheHits = samples.filter((s) => s.asset?.transfer === 0).length
  const budgets = await page.evaluate(async () => {
    const c = await import('./client.mjs')
    const r = await c.load(),
      f = await c.sources()

    const tests = {}
    const deny = async (label, fn) => {
      try {
        await fn()
      } catch (e) {
        tests[label] = e.message
        return
      }
      throw Error('Expected rejection of ' + label)
    }
    await deny('empty', () => c.build(r, f, ''))
    await deny('oversized', () => c.build(r, f, 'a'.repeat(1025)))
    await deny('directive', () => c.build(r, f, '#include <stdio.h>'))
    await deny('diagnosticLimit', () => c.build(r, f, 'next = ; '.repeat(100)))
    await deny('badModule', () => c.execute(r, new Uint8Array([0, 1])))
    await deny('outputLimit', () => c.execute(r, new Uint8Array(32769)))
    const withImport = new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 2, 8, 1, 1, 97, 1, 98, 3, 127, 0])
    if (!WebAssembly.validate(withImport)) throw Error('Bad import test fixture')
    await deny('validModuleWithImport', () => c.execute(r, withImport))
    await deny('compilerAsUserProgram', () => c.execute(r, r.compiler))
    const corrupted = r.compiler.slice()
    corrupted[9] ^= 1
    await deny('compilerIntegrity', () => c.build({ ...r, compiler: corrupted }, f, c.originalLine(f)))
    return tests
  })
  assert.match(budgets.validModuleWithImport, /Forbidden/)
  assert.match(budgets.compilerIntegrity, /integrity/)
  assert.match(budgets.diagnosticLimit, /limit/)
  await submit()
  assert.equal(await page.textContent('#base'), '12')
  assert.equal(await page.textContent('#changed'), '15')
  await screen('compare')
  await page.click('summary')
  assert.equal(await page.locator('#rows > div').count(), 8)
  await screen('records')
  await page.click('summary')
  await submit('invalid')
  const diagnostic = await page.innerText('#errors')
  assert.match(diagnostic, /engine.c\(32\).*expression expected/)
  await screen('diagnostic')
  const start = Date.now()
  await submit('loop')
  const timeout = await page.innerText('#errors')
  assert.match(timeout, /run timeout/)
  const timeoutWallMs = Date.now() - start
  await screen('timeout')
  await submit('restore')
  assert.equal(await page.innerText('#changed'), '12')
  await page.fill('#body', 'next = s->value + 3 * n;')
  await submit()
  assert.equal(await page.innerText('#changed'), '18')
  await page.fill('#body', 'return TRACE_OVERFLOW;')
  await submit()
  assert.equal(await page.innerText('#changed'), 'Error 3')
  await page.setViewportSize({ width: 390, height: 844 })
  await submit('double')
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await screen('mobile')
  assert.deepEqual(errors, [])
  assert.ok(requests.every((r) => r.url.startsWith(url) && r.method === 'GET'))
  const sizes = {}
  for (const file of [
    'vendor/cc.wasm',
    'vendor/stddef.h',
    'vendor/stdint.h',
    'compiler.mjs',
    'wasi.mjs',
    'limits.mjs',
  ]) {
    const bytes = readFileSync(new URL(file, import.meta.url))
    sizes[file] = { bytes: bytes.length, br: brotliCompressSync(bytes).length }
  }
  const report = {
    browser: name,
    version: browser.version(),
    cpu: cpus()[0].model,
    node: process.version,
    sizes,
    cold,
    median,
    samples,
    cacheHits,
    budgets,
    diagnostic,
    timeout,
    timeoutWallMs,
    controls:
      'Lazy load, syntax error, loop, recovery, manual edit to 18, overflow return, 390 px layout, loopback GET only',
  }
  writeFileSync(new URL('report.json', dir), JSON.stringify(report, null, 2) + '\n')
  console.log(JSON.stringify({ ...report, samples: samples[0] }, null, 2))
} finally {
  await browser.close()
}
