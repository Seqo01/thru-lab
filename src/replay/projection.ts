// Original orthographic camera math retained for the projection regression tests.
export type View = { yaw: number; pitch: number; zoom: number; spread: number }
export const home: View = { yaw: 0.69, pitch: 0.47, zoom: 1, spread: 1 }
type Pt = [number, number]
export function frame(w: number, h: number, v: View) {
  const c = Math.cos(v.yaw),
    s = Math.sin(v.yaw),
    t = Math.sin(v.pitch),
    rise = Math.cos(v.pitch)
  const k = Math.min(w / (w < 700 ? 660 : 845), h / 625, 1.6) * v.zoom
  const x0 = w * 0.5,
    y0 = h * (w < 580 ? 0.54 : 0.525)
  const levels = [40 + 110 * v.spread, 0, -40 - 110 * v.spread]
  const point = (x: number, y: number, z: number): Pt => [x * c - z * s, (x * s + z * c) * t - y * rise]
  const project = (x: number, y: number, z: number): Pt => {
    const [u, b] = point(x, y, z)
    return [x0 + u * k, y0 + b * k]
  }
  return { c, s, t, rise, k, x0, y0, point, project, levels }
}
type Frame = ReturnType<typeof frame>
export function pick(f: Frame, px: number, py: number) {
  const u = (px - f.x0) / f.k
  // Intersect the camera ray with each square in front-to-back order.
  return f.levels.findIndex((level, i) => {
    const depth = [30, 27, 41][i],
      r = [151, 158, 165][i]
    for (const y of [level, level - depth / 2, level - depth]) {
      const v = ((py - f.y0) / f.k + y * f.rise) / f.t
      if (Math.max(Math.abs(u * f.c + v * f.s), Math.abs(v * f.c - u * f.s)) <= r) return true
    }
    return false
  })
}
