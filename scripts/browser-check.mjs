// Optional Playwright Core harness. Uses a fresh context against Vite preview.
// No requests to Betanet unless --live is explicitly supplied.
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import records from '../src/replay/records.json' with { type: 'json' }
const { firefox, chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright-core')
const browser = process.argv.includes('--chromium')
  ? await chromium.launch({ chromiumSandbox: true, executablePath: process.env.CHROMIUM_BIN })
  : await firefox.launch({ headless: !process.env.DISPLAY })
const origin = 'http://127.0.0.1:' + (process.env.PORT || 4173)
const live = process.argv.includes('--live')
const page = await browser.newPage({ viewport: { width: 1440, height: 960 } })
const errors = [],
  assets = []
page.setDefaultTimeout(8000)
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (e) => {
  if (/Content-Security-Policy/.test(e.text())) errors.push(e.text().slice(0, 100))
})
page.on('request', (r) => {
  const u = new URL(r.url())
  if (u.origin === origin) assets.push(u.pathname)
  else if (
    live &&
    u.origin === 'https://rpc.betanet.thru.org' &&
    /QueryService\/(ListTransactions|GetTransaction|GetBlock)$/.test(u.pathname)
  ) {
    if (r.headers().authorization || r.headers().cookie) errors.push('Private request header')
  } else if (u.protocol === 'https:' || u.protocol === 'http:') errors.push('Unexpected origin or method')
})
const open = async (path) => {
  await page.goto(origin + path)
  await page.waitForSelector('main, .app', { timeout: 7000 })
}
const click = async (sel) => page.locator(sel).first().click()
const see = async (text) =>
  page.getByText(text, { exact: false }).filter({ visible: true }).first().waitFor()
const width = async () =>
  assert.ok(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    'overflow ' + page.url(),
  )
const shot = async (name) => {
  if (!process.argv.includes('--screenshots')) return
  mkdirSync('docs/screenshots/release', { recursive: true })
  await page.mouse.move(0, 0)
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(380)
  await page.screenshot({ path: 'docs/screenshots/release/' + name + '.png', fullPage: true })
}
const compile = async (text) => {
  if (text !== undefined) await page.fill('textarea', text)
  await click('.c-actions .run')
  await page.waitForSelector('.c-actions .run:enabled')
}
try {
  await open('/')
  await see('Start learning')
  await shot('home')
  await see('Introductory lesson')
  assert.deepEqual(
    await page
      .locator('.feature-links a')
      .evaluateAll((links) => links.map((a) => a.getAttribute('href'))),
    ['/learn', '/challenges', '/playground?mode=edit', '/live'],
  )
  await click('.feature-links a[href*="mode=edit"]')
  await see('Calculation')
  assert.equal(await page.locator('.comparison-output').count(), 0)
  await open('/')
  await click('a[href="/learn"]')
  await see('0 of 6 lessons')
  await click('.course-link')
  await click('.intro-lesson .primary')
  await click('.options button:nth-child(2)')
  await click('.prediction .primary')
  await see('State and reconstructed event match')
  await open('/challenges')
  assert.equal(await page.locator('.q-link').count(), 12)
  const challenges = await page.locator('.q-link').evaluateAll((nodes) => nodes.map((a) => a.pathname))
  // Seed only this isolated browser context. Solve the last remaining task in the UI.
  const checkProgress = async (count) => {
    await see(count === 12 ? '12/12 solved' : count + ' of 12 solved')
    assert.equal(await page.locator('.q-link .good').count(), count)
    assert.equal(await page.locator('.practice-complete').count(), Number(count === 12))
  }
  await checkProgress(0)
  await page.evaluate(
    (paths) => {
      for (const path of paths) localStorage.setItem('lab.correct.' + path.split('/').pop(), 'done')
    },
    challenges.filter((path) => path !== '/challenges/count-updates'),
  )
  await page.reload()
  await checkProgress(11)
  await click('.q-link[href="/challenges/count-updates"]')
  await click('.options button:nth-child(2)')
  await click('.prediction .primary')
  await click('.outcome a[href="/challenges"]')
  await checkProgress(12)
  await page.reload()
  await checkProgress(12)
  await see('All challenges completed')
  assert.deepEqual(
    await page.locator('.practice-complete a').evaluateAll((links) => links.map((a) => a.pathname)),
    ['/playground', '/live', '/learn'],
  )
  await click('.practice-complete a[href="/learn"]')
  await see('0 of 6 lessons')
  const courses = await page.locator('.course-link').evaluateAll((nodes) => nodes.map((a) => a.pathname))
  assert.equal(courses.length, 7)
  for (const href of [...courses, ...challenges]) {
    await open(href)
    assert.ok(await page.locator('.desk').count(), href)
    await width()
  }
  await open('/playground?step=6#code=while(1)')
  await click('.run')
  await see('State & reconstructed event match')
  await open('/playground')
  for (let i = 0; i < 8; i++) {
    await click('.run')
    await see('State & reconstructed event match')
  }
  assert.equal(await page.locator('.metrics b').first().innerText(), '77')
  await click('.play-modes button:last-child')
  await see('Calculation')
  assert.equal(await page.inputValue('textarea'), 'next = s->value + n;')
  assert.ok(!assets.some((s) => /\/(cc-|compiler-|run-)/.test(s)), 'compiler loaded before Run')
  await click('.c-actions button:last-child')
  await compile()
  await see('Original matched all eight')
  assert.deepEqual(await page.locator('.comparison-output b').allInnerTexts(), ['12', '15'])
  for (const part of ['cc-', 'compiler-', 'run-', 'trace-'])
    assert.ok(
      assets.some((s) => s.includes('/' + part)),
      part,
    )
  await shot('editor')
  await compile('next = s->value + ;')
  await see('expression expected')
  await compile('while (1) ; next = n;')
  await see('worker stopped')
  await compile('#include <stdio.h>')
  await see('Use plain C statements')
  await compile('next = s->value + 3 * n;')
  assert.equal(await page.locator('.comparison-output b').last().innerText(), '18')
  await click('.c-work .bar button')
  await compile()
  await see('Both runs produced the same state')
  await click('.play-modes button:first-child')
  assert.equal(await page.locator('.metrics b').first().innerText(), '77')
  await click('.lookup')
  await page.fill('.palette input', 'Add(3)')
  await page.keyboard.press('Enter')
  await see('Transaction replay')
  await page.keyboard.press('Escape')
  await click('[title="Next transaction"]')
  await see('Multiply(5)')
  await shot('replay')
  await page.goto(origin + '/lab')
  await see('Run Simulation')
  await click('form .run')
  await see('Running simulation')
  const footer = page.locator('.lab-footer')
  assert.deepEqual(
    await footer.locator('a').evaluateAll((links) => links.map((a) => a.getAttribute('href'))),
    [
      'https://x.com/serhatweb3',
      'https://github.com/Seqo01/thru-lab',
      '/replay',
      '/THIRD_PARTY_NOTICES.txt',
      'https://thru.org/docs/',
    ],
  )
  assert.equal(await footer.locator('a[target="_blank"][rel~="noopener"][rel~="noreferrer"]').count(), 3)
  await footer.locator('a[href="/replay"]').click()
  await see('Transaction replay')
  console.log('Intro, compiler link, shared footer and challenge progress at 0, 11 and 12 passed')
  console.log(
    'Navigation, 6 lessons, bonus, 12 challenge routes, WASM, replay, editor, diagnostics, timeout, reset and token simulation passed',
  )
  for (const w of [320, 390, 768]) {
    await page.setViewportSize({ width: w, height: 844 })
    for (const path of ['/', '/learn', '/challenges', '/replay', '/playground']) {
      await open(path)
      await width()
      if (path === '/challenges') await checkProgress(12)
      if (w === 390 && path === '/') await shot('mobile')
    }
    await click('.play-modes button:last-child')
    await click('.c-actions button:last-child')
    await compile()
    await see('Original matched all eight')
    await width()
    if (w === 390) await shot('mobile-editor')
  }
  await page.setViewportSize({ width: 1440, height: 960 })
  // This context only receives synthetic transport errors, never a fake transaction.
  const denied = await browser.newPage()
  try {
    let calls = 0
    await denied.clock.install()
    await denied.route('https://rpc.betanet.thru.org/**', async (route) => {
      calls++
      await route.fulfill({
        status: 429,
        headers: {
          'access-control-allow-origin': '*',
          'retry-after': '45',
          'access-control-expose-headers': 'retry-after',
        },
      })
    })
    await denied.goto(origin + '/live')
    await denied.waitForSelector('.live [role=alert]', { timeout: 7000 })
    assert.equal(calls, 1)
    await denied.locator('[title="Refresh activity"]').click()
    assert.equal(calls, 1)
    await denied.evaluate(() => {
      Object.defineProperty(document, 'hidden', { value: true, configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await denied.clock.fastForward(90000)
    assert.equal(calls, 1)
    await denied.evaluate(() => {
      delete document.hidden
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await denied.waitForSelector('.live [role=alert]', { timeout: 7000 })
    assert.equal(calls, 2)
  } finally {
    await denied.close()
  }
  console.log('Mobile widths, simulated 429, hidden pause and resume passed')
  if (live) {
    await open('/live?signature=' + records[3].signature)
    await page.locator('.signature, .inspect [role=alert]').first().waitFor({ timeout: 22000 })
    await page.locator('.items button, .live aside [role=alert]').first().waitFor({ timeout: 30000 })
    const loaded = await page.locator('.signature').count()
    if (loaded) assert.equal(await page.innerText('.signature code'), records[3].signature)
    console.log('Live', {
      detail: !!loaded,
      rows: await page.locator('.items button').count(),
      alerts: await page.locator('.live [role=alert]').allTextContents(),
    })
    if (loaded && (await page.locator('.items button').count())) {
      await page.waitForTimeout(3500)
      await shot('live')
    }
  }
  assert.deepEqual(errors, [])
  console.log(browser.version(), 'finished')
} finally {
  await browser.close()
}
