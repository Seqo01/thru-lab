import test from 'node:test'
import assert from 'node:assert/strict'
import rows from '../src/replay/records.json' with { type: 'json' }
import { metrics, series } from '../src/replay/chart.ts'
import { ribbon, stride } from '../src/replay/ribbon.ts'

test('each chart aligns eight measured values to the recorded operations', () => {
  const sources = [
    rows.map((r) => Number(r.after.value)),
    rows.map((r) => Number(r.after.count)),
    rows.map((r) => r.consumedComputeUnits),
  ]
  for (const [m, name] of metrics.entries()) {
    const { points, ticks, floor, ceiling, line } = series(rows, name)
    assert.deepEqual(
      points.map((p) => p.value),
      sources[m],
    )
    assert.equal(points[0].x, 0)
    assert.equal(points.at(-1)?.x, 100)
    assert.ok(ticks.every((t, i) => !i || ticks[i - 1] < t))
    assert.doesNotMatch(line, /NaN|Infinity/)
    for (const { value, y } of points) {
      assert.ok(y >= 0 && y <= 100)
      assert.equal(Math.round((1 - y / 100) * (ceiling - floor) + floor), value)
    }
  }
})
test('the optional 3D view shares continuous geometry and normals across transactions', () => {
  const meshes = ribbon(rows)
  assert.equal(meshes.length, 8)
  for (const [i, geometry] of meshes.entries()) {
    for (const name of ['position', 'normal']) {
      const data = geometry.attributes[name].array
      assert.ok(data.every(Number.isFinite))
      if (i)
        assert.deepEqual(
          meshes[i - 1].attributes[name].array.slice(-3 * stride),
          data.slice(0, 3 * stride),
        )
    }
    geometry.dispose()
  }
})
