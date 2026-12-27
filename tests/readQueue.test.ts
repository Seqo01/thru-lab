import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ReadQueue, CoolingDown, retryAfter, backoff } from '../src/trace/readQueue.ts'
function fixture() {
  let now = 0
  const reads = new ReadQueue(
    () => 20000,
    () => now,
    async (ms) => {
      now += ms
    },
  )
  const controller = new AbortController()
  return {
    reads,
    signal: controller.signal,
    time: () => now,
    advance: (ms: number) => {
      now += ms
    },
  }
}
test('Live shares concurrent reads, respects subscriber cancellation and expires cached results', async () => {
  const { reads, signal, advance } = fixture()
  let n = 0
  const load = async () => ++n
  const c = new AbortController()
  const first = reads.read('tx', 60, c.signal, load)
  const second = reads.read('tx', 60, signal, load)
  c.abort()
  await assert.rejects(first, { name: 'AbortError' })
  assert.equal(await second, 1)
  assert.equal(await reads.read('tx', 60, signal, load), 1)
  advance(61)
  assert.equal(await reads.read('tx', 60, signal, load), 2)
})
test('Live spaces public reads, skips cancelled queued work and never caches failures', async () => {
  const { reads, signal, time, advance } = fixture()
  const c = new AbortController()
  const first = reads.read('one', 100, signal, async () => time())
  const ignored = reads.read('stale', 100, c.signal, async () => assert.fail())
  c.abort()
  await assert.rejects(ignored, { name: 'AbortError' })
  assert.equal(await first, 0)
  assert.equal(await reads.read('two', 100, signal, async () => time()), 1550)
  for (const wait of [20000, 30000, 60000]) {
    await assert.rejects(
      reads.read('one', 100, signal, async () => {
        throw Error('rate')
      }),
      /rate/,
    )
    assert.equal(reads.cooldown, wait)
    await assert.rejects(
      reads.read('one', 100, signal, async () => assert.fail()),
      CoolingDown,
    )
    advance(wait)
  }
  assert.equal(await reads.read('one', 100, signal, async () => 42), 42)
})
test('Live handles Retry-After in seconds or HTTP dates and caps its own backoff', () => {
  assert.equal(retryAfter('62', 0), 62000)
  assert.equal(retryAfter(new Date(25000).toUTCString(), 1000), 24000)
  assert.equal(retryAfter(null, 1), 0)
  assert.equal(retryAfter('invalid', 1), 0)
  assert.equal(backoff(999), 240000)
})
