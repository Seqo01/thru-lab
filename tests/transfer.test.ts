import { test } from 'node:test'
import assert from 'node:assert/strict'
import { reducer, initial, duration, describeFrame, parseAmount } from '../src/simulation/transfer.ts'

const start = reducer(initial, { type: 'run' })
const finish = { type: 'tick', value: duration } as const
const done = reducer(start, finish)

test('rejects zero, malformed, over-precision and overdrawn transfers', () => {
  for (const amount of ['', '-1', '0', '0.00', '1e3', 'Infinity', 'x', '1.004', '1250.01']) {
    const draft = reducer(initial, { type: 'edit', amount })
    assert.equal(reducer(draft, { type: 'run' }), draft)
    assert.equal(reducer(draft, { type: 'toggle' }), draft)
  }
  assert.equal(parseAmount('001.10'), 110)
})
test('only forward playback settles, once per run', () => {
  const scrub = reducer(start, { type: 'seek', value: duration })
  assert.equal(scrub.balances, initial.balances)
  assert.deepEqual(done.balances, { Alice: 115000, Bob: 60000 })
  for (const type of ['toggle', 'replay'] as const) {
    const replay = reducer(done, { type })
    assert.equal(replay.playing, true)
    assert.equal(reducer(replay, finish).balances, done.balances)
    const seek = reducer(replay, { type: 'seek', value: 500 })
    assert.equal(reducer(reducer(seek, { type: 'toggle' }), finish).balances, done.balances)
  }
  assert.equal(reducer(reducer(done, { type: 'run' }), finish).balances.Alice, 105000)
})
test('reverse and full balance replay', () => {
  const reverse = reducer(done, { type: 'swap' })
  const back = reducer(reverse, { type: 'run' })
  assert.equal(describeFrame(back).position, 1)
  assert.deepEqual(reducer(back, finish).balances, initial.balances)
  const all = reducer(reverse, { type: 'edit', amount: '600.00' })
  const empty = reducer(reducer(all, { type: 'run' }), finish)
  assert.equal(empty.balances.Bob, 0)
  assert.equal(reducer(empty, { type: 'run' }), empty)
  assert.equal(reducer(reducer(empty, { type: 'replay' }), finish).balances.Bob, 0)
})
test('speed, pause, stage boundaries, scrubbing, and editing', () => {
  const fast = reducer(start, { type: 'speed', value: 2 })
  const at = reducer(fast, { type: 'tick', value: 800 })
  assert.equal(describeFrame(at).stage.name, 'Authorize')
  const paused = reducer(at, { type: 'toggle' })
  assert.equal(reducer(paused, finish), paused)
  const middle = reducer(paused, { type: 'seek', value: duration * 0.64 })
  assert.equal(describeFrame(middle).stage.name, 'Transfer')
  assert.equal(describeFrame(middle).position, 0.5)
  assert.equal(describeFrame(done).stage.name, 'Complete')
  assert.equal(reducer(at, { type: 'swap' }).playing, false)
})

test('fractional runs conserve units and are independent of frame cadence', () => {
  let state = reducer(initial, { type: 'edit', amount: '0.29' })
  for (let i = 1; i <= 100; i++) {
    const playing = reducer(state, { type: 'run' })
    state = playing
    for (let frame = 0; frame < 81; frame++) state = reducer(state, { type: 'tick', value: 101 })
    assert.deepEqual(state, reducer(playing, finish))
    assert.equal(state.balances.Alice, 125000 - 29 * i)
    assert.equal(state.balances.Alice + state.balances.Bob, 175000)
  }
})
