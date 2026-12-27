import { useMemo, useRef } from 'react'
import { Billboard } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { type Account } from '../simulation/transfer'
import { Halo } from './Studio'

const chrome = new T.MeshStandardMaterial({ color: '#898f9c', metalness: 0.97, roughness: 0.19 })
const black = new T.MeshStandardMaterial({ color: '#25262f', metalness: 0.83, roughness: 0.25 })
const led = new T.MeshBasicMaterial({ color: new T.Color(4, 0.01, 0.045) })
const smoke = new T.MeshPhysicalMaterial({
  color: '#1e222a',
  roughness: 0.17,
  metalness: 0.52,
  transparent: true,
  opacity: 0.79,
  clearcoat: 1,
  clearcoatRoughness: 0.08,
  side: T.DoubleSide,
})

function slab(width: number, height: number, radius: number, bevel: number) {
  const shape = new T.Shape()
  const x = width / 2 - radius,
    y = x - 0.12
  shape.absarc(x, y, radius, 0, Math.PI / 2, false)
  shape.absarc(-x, y, radius, Math.PI / 2, Math.PI, false)
  shape.absarc(-x, -y, radius, Math.PI, Math.PI * 1.5, false)
  shape.absarc(x, -y, radius, Math.PI * 1.5, Math.PI * 2, false)
  shape.closePath()
  const geo = new T.ExtrudeGeometry(shape, {
    depth: height - bevel * 2,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 3,
    curveSegments: 6,
  })
  return toCreasedNormals(geo.center().rotateX(-Math.PI / 2), 0.65)
}

// Merge static details by finish so the two assemblies share buffers.
function assembly() {
  const parts = new Map<T.Material, T.BufferGeometry[]>()
  function add(mat: T.Material, geo: T.BufferGeometry, y: number, x = 0, z = 0) {
    if (!parts.has(mat)) parts.set(mat, [])
    parts.get(mat)!.push((geo.index ? geo.toNonIndexed() : geo).translate(x, y, z))
  }
  for (const y of [-0.72, -0.38, -0.04]) {
    add(smoke, slab(2.82, 0.185, 0.27, 0.035), y)
    add(chrome, slab(2.84, 0.04, 0.27, 0.017), y - 0.098)
    add(chrome, slab(2.83, 0.029, 0.27, 0.013), y + 0.091)
    add(black, slab(2.62, 0.064, 0.25, 0.018), y - 0.15)
    if (y < -0.1) add(led, slab(2.45, 0.021, 0.24, 0.007), y + 0.132)
  }
  add(black, slab(2.62, 0.053, 0.22, 0.023), 0.078)
  add(smoke, slab(2.5, 0.035, 0.2, 0.014), 0.115)
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      add(chrome, new T.CylinderGeometry(0.046, 0.046, 0.015, 16), 0.134, side * 1.055, end * 0.91)
      add(black, new T.CylinderGeometry(0.023, 0.023, 0.016, 6), 0.135, side * 1.055, end * 0.91)
      for (const y of [-0.72, -0.38, -0.04]) {
        add(led, new RoundedBoxGeometry(0.24, 0.036, 0.018, 2, 0.009), y, side * 0.98, end * 1.327)
        add(led, new RoundedBoxGeometry(0.018, 0.036, 0.22, 2, 0.009), y, side * 1.448, end * 0.86)
      }
    }
    for (let j = -4; j <= 4; j++) {
      add(black, new T.BoxGeometry(0.025, 0.067, 0.013), -0.39, j * 0.058, side * 1.33)
      add(chrome, new T.BoxGeometry(0.13, 0.009, 0.014), 0.134, side * 0.986, j * 0.053)
    }
  }
  add(chrome, new T.CylinderGeometry(0.62, 0.65, 0.058, 80), 0.159)
  add(black, new T.CylinderGeometry(0.58, 0.59, 0.064, 80), 0.17)
  add(led, new T.CylinderGeometry(0.39, 0.43, 0.03, 80), 0.216)
  add(black, new T.CylinderGeometry(0.35, 0.37, 0.032, 80), 0.226)
  for (const r of [0.16, 0.49, 0.72, 0.76]) {
    add(
      r === 0.49 ? led : chrome,
      new T.TorusGeometry(r, r < 0.6 ? 0.012 : 0.006, 6, 96).rotateX(Math.PI / 2),
      r > 0.6 ? 0.139 : r === 0.49 ? 0.205 : 0.245,
    )
  }
  return [...parts].map(([material, pieces]) => ({ material, geometry: mergeGeometries(pieces) }))
}
const plates = assembly()

type Props = { name: Account; strength: number }
export function Platform({ name, strength }: Props) {
  const body = useRef<T.Group>(null!)
  const pulse = useRef<T.Mesh>(null!)
  const light = useRef<T.PointLight>(null!)
  const side = name === 'Alice' ? -1 : 1
  const core = useMemo(() => new T.Color(4, 0.038, 0.07), [])
  useFrame(({ clock }) => {
    body.current.position.y = 0.025 * Math.sin(clock.elapsedTime * 1.3 + side) + strength * 0.07
    pulse.current.scale.setScalar(0.24 + strength * 0.85)
    light.current.intensity = 1.9 + strength * 5
  })
  return (
    <group position-x={3.7 * side}>
      <group ref={body}>
        {plates.map((part) => (
          <mesh key={part.material.uuid} {...part} />
        ))}
        <mesh position-y={0.26}>
          <cylinderGeometry args={[0.127, 0.142, 0.042, 48]} />
          <meshBasicMaterial color={core} />
        </mesh>
        <mesh position-y={0.285} rotation-x={-Math.PI / 2} ref={pulse}>
          <torusGeometry args={[1, 0.013, 6, 80]} />
          <meshBasicMaterial transparent opacity={0.28 + strength * 0.7} color={core} />
        </mesh>
        <pointLight ref={light} position-y={0.64} color="#ff0025" distance={2.35} />
        <Billboard position-y={0.34} scale={[2.5, 1.25, 1]}>
          <Halo power={1.4} />
        </Billboard>
        <group position-y={0.31} rotation-x={-Math.PI / 2} scale={3.1}>
          <Halo power={0.78} />
        </group>
        <Billboard position-y={-0.96} scale={[4.6, 0.84, 1]}>
          <Halo power={0.42} />
        </Billboard>
      </group>
    </group>
  )
}
