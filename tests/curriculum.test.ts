import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  lessons,
  challenges,
  challengeUrl,
  lessonUrl,
  minutes,
  solved,
  markCorrect,
  stepsDone,
  resume,
  stepKey,
  save,
  checkAccess,
  practice,
} from '../src/lab/curriculum.ts'
import { complete } from '../src/lab/course.ts'
import { compare, engine } from '../src/replay/engine.ts'
import rows from '../src/replay/records.json' with { type: 'json' }

test('all lesson steps and challenges have unique links and actionable feedback', () => {
  assert.equal(lessons.length, 6)
  const links = lessons.flatMap((l) => l.steps.map((_, i) => lessonUrl(l, i)))
  assert.equal(links.length, 18)
  assert.equal(new Set(links).size, links.length)
  assert.equal(challenges.length, 12)
  assert.equal(new Set(challenges.map(challengeUrl)).size, challenges.length)
  for (const l of lessons) {
    assert.ok(minutes(l) > 0 && l.description && l.challenges.length >= 2)
    for (const s of l.steps)
      if (s.kind === 'quiz') assert.ok(s.question === practice || l.challenges.includes(s.question))
  }
  for (const q of [practice, ...challenges]) {
    assert.ok(q.hint && q.prompt)
    if (!('options' in q)) continue
    assert.equal(q.options.filter((o) => o.correct).length, 1)
    assert.ok(q.options.every((o) => o.feedback))
  }
})
test('Trace byte fields, event, history and roles agree with the recorded cases', () => {
  const run = engine(new WebAssembly.Module(readFileSync('src/replay/trace.wasm')))
  for (const r of [...lessons.map((l) => l.record), ...challenges.map((q) => q.record)]) {
    assert.ok(compare(r, run, rows[Number(r.id) - 2]?.afterHex ?? null).ok)
  }
  const [first, vm, accounts] = lessons.map((l) => l.record)
  assert.equal(first.before?.count, '4')
  assert.deepEqual(
    rows.slice(0, 5).map((r) => r.after.count),
    ['0', '1', '2', '3', '4'],
  )
  assert.equal(vm.instructionHex, '0402001400000000000000')
  assert.equal(vm.event.value, '200')
  assert.equal(vm.before?.value, '10')
  assert.equal(accounts.rw.length, 1)
  assert.equal(accounts.ro.length, 0)
  assert.equal(accounts.event.index, 2)
  assert.equal(accounts.after.value, '77')
})
test('simulated Trace permissions require all three conditions', () => {
  for (let mask = 0; mask < 8; mask++) {
    assert.equal(
      checkAccess({ writable: !!(mask & 1), owner: !!(mask & 2), authority: !!(mask & 4) }),
      mask === 7,
    )
  }
})
test('legacy progress, answering a challenge and guided completion are independent', () => {
  const storage = new Map<string, string>()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => storage.get(k),
      setItem: (k: string, v: string) => storage.set(k, v),
    },
  })
  try {
    const [first, second] = lessons
    complete(0)
    assert.equal(resume(first), lessonUrl(first, 1))
    for (const q of challenges) {
      markCorrect(q)
      markCorrect(q)
      assert.equal(solved(q), true)
    }
    assert.deepEqual(stepsDone(first), [true, false, false])
    assert.deepEqual(stepsDone(second), [false, false, false])
    assert.equal(storage.size, challenges.length + 1)
    save(stepKey(second, 1))
    save(stepKey(second, 0))
    assert.equal(resume(second), lessonUrl(second, 2))
    assert.equal(solved(practice), false)
  } finally {
    Reflect.deleteProperty(globalThis, 'localStorage')
  }
})
