import { useEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import { MeshReflectorMaterial } from '@react-three/drei'
import * as T from 'three'

// An HDR studio built from strip lights. Narrow and broad panels give the
// machined edges different highlights as the camera travels around them.
function studioMap() {
  const width = 512,
    height = 256
  const pixels = new Uint16Array(width * height * 4)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const a = (x / width) * 360 - 180,
        b = (y / height) * 180 - 90
      const panel = (u: number, v: number, w: number, h: number) =>
        Math.exp(-(Math.abs((a - u) / w) ** 10) - Math.abs((b - v) / h) ** 6)
      const white =
        0.013 +
        0.09 * Math.max(0, b / 90) +
        4 * panel(-65, 45, 36, 8) +
        7 * panel(48, 42, 6, 40) +
        2.6 * panel(133, 14, 18, 55) +
        3 * panel(-144, 18, 3, 46) +
        3 * panel(95, -30, 56, 4) +
        6 * panel(-8, -4, 9, 39) +
        1.4 * panel(-102, -32, 51, 5) +
        5 * panel(0, 78, 175, 4) +
        0.48 * panel(-21, 43, 18, 25)
      const red = 2 * panel(-150, -26, 22, 2) + 1.8 * panel(15, 5, 3, 25)
      const index = (y * width + x) * 4
      pixels[index] = T.DataUtils.toHalfFloat(white * 0.91 + red)
      pixels[index + 1] = T.DataUtils.toHalfFloat(white * 0.96)
      pixels[index + 2] = T.DataUtils.toHalfFloat(white * 1.08 + red * 0.014)
      pixels[index + 3] = T.DataUtils.toHalfFloat(1)
    }
  }
  const map = new T.DataTexture(pixels, width, height, T.RGBAFormat, T.HalfFloatType)
  map.mapping = T.EquirectangularReflectionMapping
  map.needsUpdate = true
  return map
}

const vertex = `
  varying vec2 coords;
  void main(){
    coords = (modelMatrix * vec4(position,1.)).xz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
  }`

// Analytic, anti-aliased grid with contact shadows around each suspended base.
const fragment = `
  varying vec2 coords;
  void main(){
    vec2 p = coords;
    vec2 uv = p / 0.85;
    vec2 grid = abs(fract(uv-.5)-.5) / max(fwidth(uv),vec2(.0001));
    float line = 1. - smoothstep(.0, .8, min(grid.x,grid.y));
    float fade = exp(-.019 * dot(p,p));
    vec2 local = vec2(abs(p.x)-3.7,p.y);
    float d = length(local);
    float shadow = smoothstep(.45,1.95,d);
    vec3 c = vec3(.006,.007,.01) * fade;
    c += line*vec3(.013,.014,.018)*fade;
    c *= .09 + .91*shadow;
    c += vec3(.22,.001,.007) * exp(-.97*d*d);
    gl_FragColor = vec4(c,1.);
  }`

export function Studio({ low }: { low: boolean }) {
  const map = useMemo(studioMap, [])
  const scene = useThree((s) => s.scene)
  useEffect(() => {
    scene.environment = map
    scene.environmentIntensity = 0.62
    return () => {
      scene.environment = null
      map.dispose()
    }
  }, [scene, map])
  return (
    <>
      <color attach="background" args={['#101115']} />
      <ambientLight intensity={0.28} />
      <directionalLight position={[-4, 9, 3]} intensity={1.1} />
      <directionalLight position={[5, 3, -7]} intensity={2.1} color="#deebff" />
      <pointLight position={[0, 1.6, 1]} color="#ff1021" intensity={4} />
      {!low && (
        <mesh rotation-x={-Math.PI / 2} position-y={-1.33} renderOrder={-10}>
          <planeGeometry args={[150, 150]} />
          <MeshReflectorMaterial
            transparent
            opacity={0.105}
            resolution={512}
            blur={[120, 55]}
            mixBlur={1}
            mixStrength={6}
            mirror={1}
            color="#44444a"
            roughness={1}
            envMapIntensity={0}
          />
        </mesh>
      )}
      <mesh rotation-x={-Math.PI / 2} position-y={-1.32}>
        <planeGeometry args={[90, 90]} />
        <shaderMaterial
          vertexShader={vertex}
          fragmentShader={fragment}
          transparent
          blending={T.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
    </>
  )
}

// Local light scatter, rendered in scene space and occluded by solid geometry.
const glowFragment = `
  varying vec2 tex;
  uniform vec3 tint;
  void main(){
    float r = length(tex-.5)*2.;
    float alpha = pow(max(0.,1.-r),3.);
    gl_FragColor = vec4(tint,alpha);
  }`
const glowVertex = `
  varying vec2 tex;
  void main(){
    tex=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`
export function Halo({ power = 1 }: { power?: number }) {
  const uniforms = useMemo(
    () => ({ tint: { value: new T.Vector3(power, power * 0.005, power * 0.014) } }),
    [power],
  )
  return (
    <mesh>
      <planeGeometry />
      <shaderMaterial
        transparent
        depthWrite={false}
        blending={T.AdditiveBlending}
        vertexShader={glowVertex}
        fragmentShader={glowFragment}
        uniforms={uniforms}
      />
    </mesh>
  )
}
