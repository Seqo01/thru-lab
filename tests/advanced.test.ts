import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  failure,
  advanced,
  init,
  creationSlot,
  successAge,
  proofSlot,
  resources,
  evaluate,
  fitsGuard,
  guard,
  type Task,
} from '../src/lab/advanced.ts'
import rows from '../src/replay/records.json' with { type: 'json' }

test('Trace proof type and slot come from the little-endian Initialize payload', () => {
  assert.equal(proofSlot, 12478405n)
  assert.equal(successAge, 10n)
  assert.throws(() => creationSlot(rows[1].instructionHex))
  assert.throws(() => creationSlot(init.instructionHex.slice(0, -2)))
  assert.throws(() =>
    creationSlot(init.instructionHex.slice(0, 44) + '00' + init.instructionHex.slice(46)),
  )
  assert.deepEqual([-1, 0, 32, 33, 464].map(fitsGuard), [false, true, true, false, false])
  assert.ok(
    readFileSync('program/betanet/network.mjs', 'utf8').includes('age >= 0n && age <= ' + guard + 'n'),
  )
})
test('the case matches historical findings and stays outside the eight successful Replay entries', () => {
  const doc = readFileSync('docs/initialize-failure.md', 'utf8')
  const f = failure
  for (const value of [
    f.signature,
    init.rw[0],
    init.program,
    init.payer,
    f.vm + ' VM_REVERT',
    'user_error_code = ' + f.code,
    f.result + ' SIGFAULT',
    'expiry_after = ' + f.expiry,
  ])
    assert.ok(doc.includes(value), value)
  for (const n of [f.slot, f.start, f.proof, f.firstRoot, f.cu])
    assert.ok(doc.includes(n.toLocaleString('en-US')))
  assert.equal(f.slot - f.start, 3)
  assert.equal(f.slot - f.proof, 464)
  assert.equal(f.firstRoot - f.proof, 208)
  assert.ok(f.slot < Number(init.slot))
  assert.equal(rows.length, 8)
  assert.ok(rows.every((r) => r.signature !== f.signature && r.vmError === 0))
})
test('resource ceilings agree with parsed Betanet verification checks and record measurements', () => {
  const verify = readFileSync('program/betanet/integration.mjs', 'utf8')
  for (const { field, requested } of resources) {
    assert.ok(
      verify.includes(
        'assert.equal(parsed.' + field.replace('consumed', 'requested') + ', ' + requested + ')',
      ),
    )
    assert.ok(rows.every((r) => r[field] <= requested))
  }
  assert.ok(
    rows.every(
      (r, i) =>
        r.fee === '0' && r.consumedMemoryUnits === 3 && r.consumedStateUnits === (i === 0 ? 1 : 0),
    ),
  )
  const cu = rows.map((r) => r.consumedComputeUnits)
  assert.equal(Math.max(...cu) - Math.min(...cu), 1074)
})
test('each advanced challenge accepts its measured or simulated target and rejects near misses', () => {
  const tasks = advanced.flatMap((l) => l.challenges).filter((q): q is Task => !('options' in q))
  assert.equal(tasks.length, 6)
  const answers: Record<Task['view'], string[][]> = {
    freshness: [['24'], ['23'], ['25']],
    age: [['10'], ['9'], ['464']],
    compare: [
      ['1', '5'],
      ['1', '3'],
      ['5', '5'],
    ],
    budget: [
      ['38025', '4', '0'],
      ['37524', '3', '0'],
      ['37525', '3', '0'],
      ['38025', '3', '0'],
      ['38025', '4', '1'],
    ],
    map: [
      ['0', '2'],
      ['1', '2'],
      ['0', '1'],
    ],
    decode: [
      ['29', '171', '3'],
      ['28', '171', '3'],
      ['29', '170', '3'],
      ['29', '171', '2'],
    ],
  }
  for (const task of tasks) {
    const [correct, ...wrong] = answers[task.view]
    assert.equal(evaluate(task, correct), null)
    for (const values of wrong) assert.ok(evaluate(task, values))
  }
})
