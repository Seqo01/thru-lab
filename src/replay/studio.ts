import { Matrix4, Mesh, OrthographicCamera, Raycaster, Scene, Vector2, WebGLRenderer } from 'three'
import { ribbon } from './ribbon'
import { illuminate, material, software } from './finish'
import { rows } from './data'

export function studio(
  el: HTMLCanvasElement,
  initial: number,
  choose: (i: number) => void,
  preview: (i: number, x: number, y: number) => void,
) {
  const scene = new Scene()
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 100)
  camera.position.z = 30
  camera.updateMatrixWorld()
  const ray = new Raycaster(),
    pointer = new Vector2(),
    projection = new Matrix4()
  const strips = ribbon(rows).map((geometry, i) => {
    const mesh = new Mesh(geometry, material())
    mesh.userData.index = i
    mesh.material.uniforms.selected.value = i === initial ? 1 : 0
    scene.add(mesh)
    return mesh
  })
  const gl = el.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' })
  const renderer = gl
    ? new WebGLRenderer({ canvas: el, context: gl, alpha: true, antialias: true })
    : null
  const fallback = renderer ? null : software(el)
  el.dataset.renderer = renderer ? 'webgl2' : 'software'
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  const home = { yaw: 0, pitch: 0, zoom: 1 }
  const target = { ...home },
    view = { ...home }
  let selected = initial,
    hover = -1,
    pending = 0,
    last = 0,
    dirty = true,
    visible = true
  let width = 1,
    height = 1
  const ease = (x: number, b: number, t: number) => (Math.abs(b - x) < 0.0005 ? b : x + (b - x) * t)
  function request() {
    if (!pending && visible) pending = requestAnimationFrame(draw)
  }
  function draw(now: number) {
    pending = 0
    if (!width || !height) return
    const t = reduce.matches ? 1 : 1 - Math.exp(-Math.min(45, now - last) / 86)
    last = now
    let again = false
    for (const key of ['yaw', 'pitch', 'zoom'] as const) {
      if (view[key] !== target[key]) {
        view[key] = ease(view[key], target[key], t)
        if (key !== 'zoom') dirty = true
        again ||= view[key] !== target[key]
      }
    }
    const compact = width < 680
    scene.rotation.set(view.pitch, view.yaw, compact ? 0.36 : 0.041, 'YXZ')
    scene.updateMatrixWorld()
    const scale = Math.min(width / (compact ? 16.3 : 17.3), height / (compact ? 9 : 6.42)) * view.zoom
    camera.left = -width / (2 * scale)
    camera.right = -camera.left
    const center = height * (compact ? 0.56 : 0.535)
    camera.top = center / scale
    camera.bottom = (center - height) / scale
    camera.updateProjectionMatrix()
    for (const strip of strips) {
      const i = strip.userData.index
      const uniforms = strip.material.uniforms
      for (const key of ['selected', 'hover']) {
        const dest = (key === 'selected' ? selected : hover) === i ? 1 : 0
        const item = uniforms[key]
        item.value = ease(item.value, dest, t)
        again ||= item.value !== dest
      }
      if (dirty) illuminate(strip)
    }
    dirty = false
    if (renderer) renderer.render(scene, camera)
    else
      fallback!(strips, projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    if (again) request()
  }
  const resize = new ResizeObserver(([entry]) => {
    width = entry.contentRect.width
    height = entry.contentRect.height
    if (!width || !height) return
    const ratio = renderer ? Math.min(devicePixelRatio, 2) : Math.min(1.5, 1400 / width)
    el.width = Math.round(width * ratio)
    el.height = Math.round(height * ratio)
    renderer?.setSize(el.width, el.height, false)
    dirty = true
    request()
  })
  resize.observe(el)
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    if (visible) request()
  })
  visibility.observe(el)
  function zoom(f: number) {
    target.zoom = Math.min(2.25, Math.max(0.62, target.zoom * f))
    request()
  }
  function reset() {
    Object.assign(target, home)
    request()
  }
  function rotate(dx: number, dy: number) {
    target.yaw += dx
    target.pitch = Math.max(-1.32, Math.min(1.32, target.pitch + dy))
    request()
  }
  function hit(e: PointerEvent) {
    const r = el.getBoundingClientRect()
    pointer.set((2 * (e.clientX - r.left)) / width - 1, 1 - (2 * (e.clientY - r.top)) / height)
    ray.setFromCamera(pointer, camera)
    return ray.intersectObjects(strips, false)[0]?.object.userData.index ?? -1
  }
  function unhover() {
    if (hover === -1) return
    hover = -1
    preview(-1, 0, 0)
    el.style.cursor = ''
    request()
  }
  const touches = new Map<number, Vector2>()
  let tap: Vector2 | null = null
  function distance() {
    const [a, b] = touches.values()
    return a.distanceTo(b)
  }
  function down(e: PointerEvent) {
    if (e.button !== 0) return
    el.setPointerCapture(e.pointerId)
    unhover()
    const pos = new Vector2(e.clientX, e.clientY)
    touches.set(e.pointerId, pos)
    tap = touches.size === 1 ? pos.clone() : null
  }
  function move(e: PointerEvent) {
    const prev = touches.get(e.pointerId)
    if (!prev) {
      if (e.pointerType === 'touch') return
      const i = hit(e)
      if (i !== hover) {
        hover = i
        el.style.cursor = i < 0 ? '' : 'pointer'
        request()
      }
      const r = el.getBoundingClientRect()
      preview(i, e.clientX - r.left, e.clientY - r.top)
      return
    }
    const d = touches.size === 2 ? distance() : 0
    const dx = e.clientX - prev.x,
      dy = e.clientY - prev.y
    prev.set(e.clientX, e.clientY)
    if (tap && prev.distanceTo(tap) < 5) return
    tap = null
    if (d) zoom(distance() / d)
    else rotate(dx * 0.006, dy * 0.006)
  }
  function up(e: PointerEvent) {
    if (tap && touches.has(e.pointerId) && e.type === 'pointerup') {
      const i = hit(e)
      if (i !== -1) choose(i)
    }
    tap = null
    touches.delete(e.pointerId)
  }
  function wheel(e: WheelEvent) {
    if (e.ctrlKey) return
    e.preventDefault()
    unhover()
    zoom(Math.exp(-Math.max(-150, Math.min(150, e.deltaY)) * 0.0016))
  }
  function key(e: KeyboardEvent) {
    const k = e.key.toLowerCase()
    if (k === 'a' || k === 'd') rotate(k === 'a' ? -0.12 : 0.12, 0)
    if (k === 'w' || k === 's') rotate(0, k === 'w' ? -0.12 : 0.12)
    if (k === '+' || k === '-') zoom(k === '+' ? 1.16 : 0.86)
    if (k === '0') reset()
  }
  const events = new AbortController(),
    opts = { signal: events.signal }
  el.addEventListener('wheel', wheel, { ...opts, passive: false })
  el.addEventListener('pointerdown', down, opts)
  el.addEventListener('pointermove', move, opts)
  el.addEventListener('pointerup', up, opts)
  el.addEventListener('lostpointercapture', up, opts)
  el.addEventListener('pointerleave', unhover, opts)
  el.addEventListener('keydown', key, opts)
  el.addEventListener('webglcontextrestored', request, opts)
  return {
    reset,
    zoom,
    select: (i: number) => {
      selected = i
      request()
    },
    dispose: () => {
      events.abort()
      resize.disconnect()
      visibility.disconnect()
      cancelAnimationFrame(pending)
      strips.forEach((m) => {
        m.geometry.dispose()
        m.material.dispose()
      })
      renderer?.dispose()
    },
  }
}
