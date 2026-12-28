import { frame, home, pick } from '../src/replay/projection.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import rows from '../src/replay/records.json' with { type: 'json' }
import { compare, engine, max, fromHex, hex } from '../src/replay/engine.ts'

const artifact = readFileSync('src/replay/trace.wasm')
const run = engine(new WebAssembly.Module(artifact))
const report = readFileSync('docs/betanet-results.md', 'utf8')

test('replay uses the documented C engine and public Betanet signatures', () => {
  assert.ok(report.includes(createHash('sha256').update(artifact).digest('hex')))
  assert.deepEqual(readFileSync('src/replay/engine.c'), readFileSync('program/trace/engine.c'))
  assert.equal(new Set(rows.map((r) => r.signature)).size, 8)
  for (const row of rows) {
    assert.ok(report.includes(row.signature))
    assert.ok(report.includes(row.slot) || report.includes(Number(row.slot).toLocaleString('en-US')))
    assert.equal(row.program, rows[0].program)
    assert.equal(row.payer, rows[0].payer)
    assert.deepEqual(row.rw, rows[0].rw)
  }
  assert.equal(
    rows.reduce((n, r) => n + r.consumedComputeUnits, 0),
    301154,
  )
  assert.equal(
    rows.reduce((n, r) => n + BigInt(r.fee), 0n),
    0n,
  )
})

test('sequential WASM replay reproduces eight snapshots and events', () => {
  let state: Uint8Array = new Uint8Array(25)
  const values = ['9', '10', '200', '171', '9', '12', '60', '77']
  assert.equal(rows.length, 8)
  rows.forEach((r, i) => {
    const check = compare(r, run, rows[i - 1]?.afterHex ?? null)
    assert.ok(check.ok, r.label)
    assert.equal(check.count, String(i))
    assert.equal(check.value, values[i])
    assert.equal(check.encoded, r.event.hex)
    const next = run(state, r.tag, BigInt(r.operand))
    assert.equal(hex(next.state), r.afterHex.slice(66))
    state = next.state
  })
})

test('a changed input, chain snapshot, instruction or event fails verification', () => {
  const r = rows[1]
  for (const changed of [
    { beforeHex: null },
    { afterHex: r.afterHex.replace(/..$/, 'fa') },
    { instructionHex: '0302000100000000000000' },
    { event: { ...r.event, hex: rows[2].event.hex } },
    { operand: '2' },
    { vmError: 1 },
  ])
    assert.equal(compare({ ...r, ...changed }, run, rows[0].afterHex).ok, false)
})

test('playground rejects overflow and underflow without changing the state', () => {
  const state = fromHex(rows[0].afterHex).slice(33)
  for (const [op, n, code] of [
    [1, 8n, 5],
    [2, max, 3],
    [3, 10n, 4],
    [4, max, 3],
    [5, 1n, 7],
  ] as const) {
    const out = run(state, op, n)
    assert.equal(out.code, code)
    assert.deepEqual(out.state, state)
  }
  assert.throws(() => run(state, 1, max + 1n))
  assert.throws(() => run(state, 1, -1n))
  assert.equal(run(new Uint8Array(25), 1, max).value, String(max))
})
test('3D picking follows the camera and maps the three layers to the inspector', () => {
  for (const yaw of [0, 0.4, 1.6, 3.4, 5]) {
    const f = frame(900, 650, { ...home, yaw })
    f.levels.forEach((y, i) => assert.equal(pick(f, ...f.project(0, y, 0)), i))
    assert.equal(pick(f, 0, 0), -1)
  }
})
