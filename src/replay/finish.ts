import { DoubleSide, Matrix3, Matrix4, Mesh, ShaderMaterial, Vector3, type BufferGeometry } from 'three'
export type Strip = Mesh<BufferGeometry, ShaderMaterial>
const matrix = new Matrix3(),
  n = new Vector3()
function softbox(d: number, w: number) {
  const u = d / w
  return 1 / (1 + u * u * u * u)
}
// Sample a virtual studio at the reflection vector of each vertex. The
// camera is orthographic. Cache illumination until the model turns.
export function illuminate(mesh: Strip) {
  const { normal, finish, uv } = mesh.geometry.attributes
  matrix.getNormalMatrix(mesh.matrixWorld)
  for (let i = 0; i < normal.count; i++) {
    n.fromBufferAttribute(normal, i).applyMatrix3(matrix).normalize()
    const x = 2 * n.x * n.z,
      y = 2 * n.y * n.z,
      z = 2 * n.z * n.z - 1
    const edge = Math.abs(uv.getY(i) - 0.5) * 2
    const key = 0.56 * softbox(y - 0.32 * x - 0.52, 0.41) * (0.68 + 0.32 * z)
    const window = 0.465 * softbox(x + 0.21 * z + 0.53, 0.37) * (0.65 - 0.35 * y)
    const strip = 0.495 * softbox(y + 0.14 * x + 0.75, 0.205) * (0.75 + 0.25 * x)
    const rim = 0.21 * softbox(z + 0.54 * x + 0.07, 0.16)
    const fresnel = (1 - Math.abs(n.z)) ** 4
    const light = 0.062 + 0.08 * (1 + x) + key + window + strip + rim + 0.28 * fresnel
    const bevel = edge > 0.996 ? 0.15 : edge > 0.984 ? 0.28 : edge > 0.96 ? 0.055 : 0
    finish.setX(i, Math.min(1.04, light + bevel))
  }
  finish.needsUpdate = true
}
export function material() {
  return new ShaderMaterial({
    side: DoubleSide,
    uniforms: { selected: { value: 0 }, hover: { value: 0 } },
    vertexShader: `
      attribute float finish;
      varying float lightValue;
      varying vec2 st;
      void main(){
        lightValue=finish;
        st=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform float selected,hover;
      varying float lightValue;
      varying vec2 st;
      float grain(vec2 xy){
        vec3 p=fract(xy.xyx*vec3(.1031,.1030,.0973));
        p+=dot(p,p.yzx+33.33);
        return fract((p.x+p.y)*p.z)-.5;
      }
      void main(){
        float scratch=grain(floor(st*vec2(9.,580.)))*.058+grain(floor(st*vec2(2.,1197.)))*.036;
        float d=min(st.x,1.-st.x);
        float seam=1.-smoothstep(.0,.002+fwidth(st.x)*.72,d);
        float l=lightValue+.11*hover+scratch+grain(gl_FragCoord.xy)*.032;
        vec3 silver=vec3(l,l*.996,l*.977);
        vec3 red=vec3(.49+.66*l,.033+.245*l,.007+.157*l)+max(l-.89,0.)*vec3(.14,.44,.42);
        gl_FragColor=vec4(mix(silver,red,selected)*(1.-.56*seam),1.);
      }`,
  })
}
// On devices without WebGL 2, use the same Three meshes, camera, depth
// and studio response. Barycentric coordinates interpolate light and UV.
export function software(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!
  let image: ImageData, depth: Float32Array
  const mat = new Matrix4(),
    p = new Vector3()
  let projected = new Float32Array(0)
  return (strips: Strip[], projection: Matrix4) => {
    const w = canvas.width,
      h = canvas.height
    if (!image || image.width !== w || image.height !== h) {
      image = ctx.createImageData(w, h)
      depth = new Float32Array(w * h)
    }
    depth.fill(2)
    image.data.fill(0)
    for (const mesh of strips) {
      mat.multiplyMatrices(projection, mesh.matrixWorld)
      const { position, finish, uv } = mesh.geometry.attributes,
        tri = mesh.geometry.index!.array
      if (projected.length < position.count * 3) projected = new Float32Array(position.count * 3)
      const selected = mesh.material.uniforms.selected.value
      const boost = mesh.material.uniforms.hover.value * 0.11
      for (let i = 0; i < position.count; i++) {
        p.fromBufferAttribute(position, i).applyMatrix4(mat)
        projected[i * 3] = (1 + p.x) * w * 0.5
        projected[i * 3 + 1] = (1 - p.y) * h * 0.5
        projected[i * 3 + 2] = p.z
      }
      for (let i = 0; i < tri.length; i += 3) {
        const a = tri[i],
          b = tri[i + 1],
          c = tri[i + 2]
        const x = projected[a * 3],
          y = projected[a * 3 + 1]
        const bx = projected[b * 3],
          by = projected[b * 3 + 1],
          cx = projected[c * 3],
          cy = projected[c * 3 + 1]
        const det = (bx - x) * (cy - y) - (by - y) * (cx - x)
        if (Math.abs(det) < 0.00001) continue
        const x0 = Math.max(0, Math.ceil(Math.min(x, bx, cx))),
          x1 = Math.min(w - 1, Math.max(x, bx, cx))
        const y0 = Math.max(0, Math.ceil(Math.min(y, by, cy))),
          y1 = Math.min(h - 1, Math.max(y, by, cy))
        for (let j = y0; j <= y1; j++)
          for (let k = x0; k <= x1; k++) {
            const t = ((k - x) * (cy - y) - (j - y) * (cx - x)) / det
            const r = ((j - y) * (bx - x) - (k - x) * (by - y)) / det
            const s = 1 - r - t
            if (s < 0 || t < 0 || r < 0) continue
            const index = j * w + k
            const z = s * projected[a * 3 + 2] + t * projected[b * 3 + 2] + r * projected[c * 3 + 2]
            if (depth[index] < z) continue
            depth[index] = z
            const u = s * uv.getX(a) + t * uv.getX(b) + r * uv.getX(c)
            const v = s * uv.getY(a) + t * uv.getY(b) + r * uv.getY(c)
            const grain =
              ((Math.imul(Math.floor(v * 828) + Math.floor(u * 8) * 1024, 1664525) >>> 12) % 64) / 950 -
              0.033
            const l = s * finish.getX(a) + t * finish.getX(b) + r * finish.getX(c) + grain + boost
            const seam = 255 * (0.55 + 0.45 * Math.min(1, Math.min(u, 1 - u) * 225)),
              hi = Math.max(l - 0.89, 0)
            const offset = index * 4
            image.data[offset] = seam * (l + selected * (0.49 - 0.34 * l + 0.14 * hi))
            image.data[offset + 1] = seam * (l * 0.996 + selected * (0.033 - 0.751 * l + 0.44 * hi))
            image.data[offset + 2] = seam * (l * 0.977 + selected * (0.007 - 0.82 * l + 0.42 * hi))
            image.data[offset + 3] = 255
          }
      }
    }
    ctx.putImageData(image, 0, 0)
  }
}
