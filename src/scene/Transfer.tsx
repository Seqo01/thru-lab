import { useMemo, useRef } from 'react'
import { Billboard, RoundedBox } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import * as T from 'three'
import { describeFrame, duration, type State } from '../simulation/transfer'
import { Halo } from './Studio'

export const path = new T.QuadraticBezierCurve3(
  new T.Vector3(-3.7, 0.33, 0),
  new T.Vector3(0, 4.28, 0),
  new T.Vector3(3.7, 0.33, 0),
)
const wire = new T.TubeGeometry(path, 120, 0.016, 10)
const hot = new T.Color(4, 0.013, 0.055)
const red = new T.Color(1.65, 0.002, 0.014)
const silver = new T.MeshStandardMaterial({ metalness: 1, roughness: 0.155, color: '#f2f4fa' })
const dark = new T.MeshStandardMaterial({ metalness: 0.98, roughness: 0.29, color: '#3b404b' })

// Turned profile with a flat face and radiused inner and outer lips.
function band(r: number, inner: number, width: number, bevel: number) {
  const h = width / 2
  const outline = [
    [inner, -h + bevel],
    [inner + bevel, -h],
    [r - bevel, -h],
    [r, -h + bevel],
    [r, h - bevel],
    [r - bevel, h],
    [inner + bevel, h],
    [inner, h - bevel],
    [inner, -h + bevel],
  ]
  return new T.LatheGeometry(
    outline.map(([x, y]) => new T.Vector2(x, y)),
    112,
  )
}
const rim = band(0.856, 0.716, 0.156, 0.018)
const innerRim = band(0.725, 0.676, 0.121, 0.013)
const groove = band(0.859, 0.85, 0.034, 0.003)

function Gate({ at, position, idle }: { at: number; position: number; idle: boolean }) {
  const axis = useMemo(
    () =>
      new T.Quaternion().setFromUnitVectors(
        new T.Vector3(0, 1, 0),
        path
          .getTangent(at)
          .multiply(new T.Vector3(1, 0.7, 1))
          .setZ(0.205)
          .normalize(),
      ),
    [at],
  )
  const activation = idle ? 0 : Math.exp(-(((position - at) / 0.076) ** 2))
  return (
    <group position={path.getPoint(at)} quaternion={axis}>
      <mesh geometry={rim} material={silver} />
      <mesh geometry={innerRim} material={dark} />
      <mesh geometry={groove} material={dark} />
      {[-1, 1].map((side) => (
        <group key={side} position-y={0.079 * side} rotation-x={Math.PI / 2}>
          <mesh>
            <torusGeometry args={[0.808, 0.006, 8, 112]} />
            <meshStandardMaterial metalness={0.85} roughness={0.33} color="#45454b" />
          </mesh>
          <mesh>
            <torusGeometry args={[0.708, 0.011, 8, 112]} />
            <meshBasicMaterial color={[0.73 + activation * 6, 0.003 + activation * 0.09, 0.02]} />
          </mesh>
          <mesh>
            <torusGeometry args={[0.84, 0.009, 8, 112]} />
            <meshStandardMaterial color="white" metalness={1} roughness={0.12} />
          </mesh>
        </group>
      ))}
      <pointLight color="#ff0022" distance={1.6} intensity={0.65 + activation * 8} />
    </group>
  )
}

// TubeGeometry UVs use arc length. Convert the cube's Bezier parameter
// into a distance so the pulse stays locked to it during scrubbing.
const lengths = path.getLengths(200)
function Conduit({ state }: { state: State }) {
  const shader = useRef<T.ShaderMaterial>(null!)
  const uniforms = useMemo(() => ({ head: { value: 0 }, direction: { value: 1 } }), [])
  const { position, idle } = describeFrame(state)
  useFrame(({ clock }) => {
    const dir = state.sender === 'Alice' ? 1 : -1
    const u = position * 200,
      i = Math.min(199, Math.floor(u))
    const distance = T.MathUtils.lerp(lengths[i], lengths[i + 1], u - i) / lengths[200]
    const phase = (clock.elapsedTime * 0.28) % 1
    shader.current.uniforms.head.value = idle ? (dir === 1 ? phase : 1 - phase) : distance
    shader.current.uniforms.direction.value = dir
  })
  return (
    <>
      <mesh geometry={wire}>
        <meshBasicMaterial color={hot} />
      </mesh>
      <mesh>
        <tubeGeometry args={[path, 120, 0.105, 16]} />
        <shaderMaterial
          ref={shader}
          uniforms={uniforms}
          transparent
          depthWrite={false}
          blending={T.AdditiveBlending}
          vertexShader={`
          varying float along;
          varying vec3 vNormal, vView;
          void main(){
            vec4 p=modelViewMatrix*vec4(position,1.);
            vView=-p.xyz;
            vNormal=normalMatrix*normal;
            along=uv.x;
            gl_Position=projectionMatrix*p;
          }`}
          fragmentShader={`
          varying float along;
          varying vec3 vNormal, vView;
          uniform float head, direction;
          void main(){
            float facing=max(0.,dot(normalize(vNormal),normalize(vView)));
            float d=(head-along)*direction;
            float wave=exp(-abs(d)*(d<0.?180.:25.));
            float halo=pow(facing,6.);
            vec3 light=vec3(.47,.001,.008)+wave*vec3(3.,.057,.082);
            gl_FragColor=vec4(light,halo);
          }`}
        />
      </mesh>
    </>
  )
}

function Sparks({ state }: { state: State }) {
  const ref = useRef<T.BufferAttribute>(null!)
  const buffer = useMemo(() => new Float32Array(3 * 156), [])
  const { travel, idle } = describeFrame(state)
  useFrame(({ clock }) => {
    const time = idle ? clock.elapsedTime * 0.088 : state.time / duration
    const dir = state.sender === 'Alice' ? 1 : -1
    for (let i = 0; i < buffer.length / 3; i++) {
      const trailing = i < 56 && !idle
      const phase = trailing
        ? Math.max(0, travel - i * 0.0025)
        : (i * 0.618034 + time * (1 + (i % 3) * 0.15)) % 1
      const t = dir === 1 ? phase : 1 - phase
      const a = i * 7.131 + time * 14
      const r = (0.06 + ((i * 17) % 41) * 0.011) * Math.sin(Math.PI * t) * (trailing ? 0.45 : 1)
      buffer[3 * i] = (t - 0.5) * 7.4
      buffer[3 * i + 1] = 0.33 + 7.9 * t * (1 - t) + Math.sin(a) * r
      buffer[3 * i + 2] = Math.cos(a) * r
    }
    ref.current.needsUpdate = true
  })
  return (
    <points frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute ref={ref} attach="attributes-position" args={[buffer, 3]} />
      </bufferGeometry>
      <pointsMaterial
        size={0.069}
        color={red}
        transparent
        opacity={0.84}
        blending={T.AdditiveBlending}
        depthWrite={false}
      />
    </points>
  )
}

const outline = new T.EdgesGeometry(new T.BoxGeometry(0.558, 0.558, 0.558))
function Cube({ state }: { state: State }) {
  const frame = describeFrame(state)
  const ref = useRef<T.Group>(null!)
  const point = path.getPoint(frame.position)
  const scale = frame.idle
    ? 1
    : 0.16 + 0.84 * Math.min(1, frame.progress / 0.25, (1 - frame.progress) / 0.12)
  useFrame(({ clock }) => {
    const time = frame.idle ? clock.elapsedTime : state.time / 1000
    ref.current.rotation.set(
      0.19 * Math.sin(time * 0.78),
      1.08 + Math.sin(time * 0.83) * 0.36 + (frame.idle ? 0 : frame.travel * Math.PI),
      0.14 * Math.cos(time * 0.95),
    )
    ref.current.position.y = frame.idle ? 0.044 * Math.sin(1.6 * time) : 0
  })
  return (
    <group position={point}>
      <group scale={scale} ref={ref}>
        <RoundedBox args={[0.56, 0.56, 0.56]} radius={0.046} smoothness={3}>
          <meshPhysicalMaterial
            color="#fd0024"
            emissive="#ff0019"
            emissiveIntensity={0.32}
            metalness={0.24}
            roughness={0.13}
            opacity={0.75}
            transparent
            clearcoat={1}
            depthWrite={false}
          />
        </RoundedBox>
        <lineSegments geometry={outline}>
          <lineBasicMaterial color={[6, 0.68, 0.81]} />
        </lineSegments>
        <RoundedBox args={[0.28, 0.28, 0.28]} radius={0.034}>
          <meshBasicMaterial color={hot} />
        </RoundedBox>
        <lineSegments geometry={outline} scale={0.78}>
          <lineBasicMaterial color={hot} />
        </lineSegments>
        <Billboard scale={2.55}>
          <Halo power={0.38} />
        </Billboard>
      </group>
      <pointLight color="#ff0024" distance={2.45} intensity={scale * 4} />
    </group>
  )
}

export function Transfer({ state }: { state: State }) {
  const { position, idle } = describeFrame(state)
  return (
    <>
      <Conduit state={state} />
      {[0.27, 0.49, 0.73].map((at) => (
        <Gate key={at} at={at} position={position} idle={idle} />
      ))}
      <Sparks state={state} />
      <Cube state={state} />
    </>
  )
}
