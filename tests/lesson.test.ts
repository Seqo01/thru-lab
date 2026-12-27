import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { course, isCorrect, progress, complete } from '../src/lab/course.ts'
import { engine, compare } from '../src/replay/engine.ts'
import rows from '../src/replay/records.json' with { type: 'json' }

test('each exercise has one solution reproduced by the recorded C state engine', () => {
  const run = engine(new WebAssembly.Module(readFileSync('src/replay/trace.wasm')))
  const source = readFileSync('src/replay/engine.c', 'utf8')
  assert.deepEqual(
    course.examples.map((x) => x.record.label),
    ['Add(3)', 'Reset'],
  )
  for (const example of course.examples) {
    const r = example.record
    const m = compare(r, run, rows[Number(r.id) - 2].afterHex)
    assert.ok(m.ok)
    assert.ok(source.includes('case ' + example.branch + ':'))
    assert.equal(isCorrect(example, -1), false)
    assert.deepEqual(
      example.answers.filter((_, i) => isCorrect(example, i)),
      [[m.value, m.count]],
    )
  }
})
test('three independent steps can be completed out of order without storing answers', () => {
  const storage = new Map<string, string>()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => storage.get(k),
      setItem: (k: string, v: string) => storage.set(k, v),
    },
  })
  try {
    assert.deepEqual(progress(), [false, false, false])
    assert.equal(complete(2), true)
    assert.deepEqual(progress(), [false, false, true])
    complete(0)
    complete(1)
    complete(1)
    assert.ok(progress().every(Boolean))
    assert.deepEqual([...storage.values()], ['done', 'done', 'done'])
  } finally {
    Reflect.deleteProperty(globalThis, 'localStorage')
  }
})
test('blocked browser storage cannot report a saved lesson', () => {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      throw new Error('Blocked')
    },
  })
  try {
    assert.equal(complete(1), false)
    assert.deepEqual(progress(), [false, false, false])
  } finally {
    Reflect.deleteProperty(globalThis, 'localStorage')
  }
})
