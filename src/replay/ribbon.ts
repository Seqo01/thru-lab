import { BufferGeometry, CatmullRomCurve3, Float32BufferAttribute, Vector3 } from 'three'

type Receipt = { before: { value: string } | null; after: { value: string } }
const smooth = (x: number) => x * x * (3 - 2 * x)
// Centreline and roll in degrees. Arc-length sampling gives each transaction
// equal travel along the underlying curve, independently of the CPU clock.
const keys = [
  [-7.65, 0.08, -1.1, 62],
  [-6.6, -0.87, -0.34, 24],
  [-5.35, -1.26, 0.5, -8],
  [-4.05, -0.82, 1.31, -49],
  [-2.63, 0.46, 1.75, -94],
  [-1.4, 1.36, 1.3, -134],
  [-0.16, 1.75, 0.08, -145],
  [0.58, 0.84, -0.83, -180],
  [-0.12, -0.07, -1.5, -203],
  [-1.21, -0.51, -1.33, -214],
  [-1.7, -1.38, -0.72, -234],
  [-0.89, -2.08, 0.22, -292],
  [0.45, -1.67, 1.19, -349],
  [1.76, -0.21, 1.5, -385],
  [2.85, 1.08, 0.69, -428],
  [3.97, 1.52, -0.57, -472],
  [5.03, 0.8, -1.31, -507],
  [5.93, -0.37, -0.97, -534],
  [6.84, -0.48, 0.03, -568],
  [7.57, 0.14, 1, -607],
]
const steps = 116
const cross = [
  -1,
  -0.998,
  -0.994,
  -0.985,
  ...Array.from({ length: 25 }, (_, i) => (i - 12) * 0.08),
  0.985,
  0.994,
  0.998,
  1,
]
export const stride = cross.length
export function ribbon(receipts: Receipt[]) {
  // Interpolate the control polygon with a uniform cubic B-spline. Its
  // continuous curvature keeps the strips of reflected light unbroken.
  const at = (j: number, axis: number) => {
    const last = keys.length - 1
    if (j < 0) return 2 * keys[0][axis] - keys[1][axis]
    if (j > last) return 2 * keys[last][axis] - keys[last - 1][axis]
    return keys[j][axis]
  }
  function spline(time: number, axis: number) {
    const k = Math.min(keys.length - 2, Math.floor(time)),
      t = time - k,
      u = 1 - t
    return (
      (u ** 3 * at(k - 1, axis) +
        (3 * t ** 3 - 6 * t * t + 4) * at(k, axis) +
        (3 * u ** 3 - 6 * u * u + 4) * at(k + 1, axis) +
        t ** 3 * at(k + 2, axis)) /
      6
    )
  }
  const spine = new CatmullRomCurve3(
    Array.from(
      { length: (keys.length - 1) * 12 + 1 },
      (_, i) => new Vector3(spline(i / 12, 0), spline(i / 12, 1), spline(i / 12, 2)),
    ),
  )
  spine.arcLengthDivisions = 1200
  const count = receipts.length
  const values = receipts.map((r) => Number(r.after.value))
  const max = Math.log1p(Math.max(...values, 1))
  const changes = receipts.map((r, i) => values[i] - Number(r.before?.value ?? 0))
  const level = (v: number) => Math.log1p(v) / max
  function sample(s: number) {
    const u = s / count
    const i = Math.min(count - 1, Math.floor(s)),
      t = s - i
    const p = spine.getPointAt(u)
    const k = spine.getUtoTmapping(u, 0) * (keys.length - 1)
    const base = spline(k, 3)
    // Interpolate height in log space. Signed twist encodes the change in
    // value and returns to zero with zero slope at each shared boundary.
    const bend = level(Math.abs(changes[i])) * Math.sin(t * Math.PI) ** 2
    const lift = level(values[i - 1] ?? 0) * (1 - smooth(t)) + level(values[i]) * smooth(t)
    p.y += 0.4 * (lift - 0.45)
    const roll = (base * Math.PI) / 180 + 0.085 * bend * Math.sign(changes[i])
    const tangent = spine.getTangentAt(u)
    const across = new Vector3(-tangent.y, tangent.x, 0).normalize().applyAxisAngle(tangent, roll)
    const normal = tangent.clone().cross(across).normalize()
    return { p, across, normal, half: 0.68 + 0.045 * bend }
  }
  const columns = Array.from({ length: count * steps + 1 }, (_, j) => {
    const { p, across, normal, half } = sample(j / steps)
    return cross.map((v) => {
      const bevel = Math.max(0, (Math.abs(v) - 0.985) / 0.015)
      const thickness = 0.034 * (1 - v * v) - 0.014 * bevel ** 2
      return p
        .clone()
        .addScaledVector(across, v * half)
        .addScaledVector(normal, thickness)
    })
  })
  const indices: number[] = []
  for (let i = 0; i < steps; i++)
    for (let j = 0; j < stride - 1; j++) {
      const a = i * stride + j,
        b = a + stride
      indices.push(a, b, b + 1, a, b + 1, a + 1)
    }
  return receipts.map((_, segment) => {
    const positions: number[] = [],
      normals: number[] = [],
      uv: number[] = []
    for (let j = 0; j <= steps; j++) {
      const i = segment * steps + j
      const col = columns[i]
      for (let v = 0; v < stride; v++) {
        const tangent = columns[Math.min(columns.length - 1, i + 1)][v]
          .clone()
          .sub(columns[Math.max(0, i - 1)][v])
        const across = col[Math.min(stride - 1, v + 1)].clone().sub(col[Math.max(0, v - 1)])
        positions.push(...col[v].toArray())
        normals.push(...tangent.cross(across).normalize().toArray())
        uv.push(j / steps, (cross[v] + 1) / 2)
      }
    }
    const geo = new BufferGeometry()
    geo.setIndex(indices)
    geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
    geo.setAttribute('normal', new Float32BufferAttribute(normals, 3))
    geo.setAttribute('uv', new Float32BufferAttribute(uv, 2))
    geo.setAttribute('finish', new Float32BufferAttribute(new Float32Array(positions.length / 3), 1))
    geo.computeBoundingSphere()
    return geo
  })
}
