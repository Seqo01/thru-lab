import {
  memo,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
  type Ref,
} from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { CameraControls, CameraControlsImpl } from '@react-three/drei'
import { Bloom, EffectComposer, ToneMapping } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { MathUtils, PerspectiveCamera, NoToneMapping, Vector3 } from 'three'
import { describeFrame, duration, format, parseAmount, type State } from '../simulation/transfer'
import { Platform } from './Platform'
import { Transfer, path } from './Transfer'
import { Studio } from './Studio'

export type CameraActions = { reset(): void; zoom(factor: number): void }
type Props = { state: State; controls: Ref<CameraActions> }

const home = [6, 7.85, 17, 0.25, 0.8, 0] as const
const action = CameraControlsImpl.ACTION
function Rig({ controls }: Pick<Props, 'controls'>) {
  const ref = useRef<CameraControls>(null!)
  const { width, height } = useThree((s) => s.size)
  const camera = useThree((s) => s.camera as PerspectiveCamera)
  useLayoutEffect(() => {
    const distance = Math.hypot(home[0] - home[3], home[1] - home[4], home[2])
    const span = Math.max(height < 560 ? 8.2 : 7.8, ((width < 650 ? 12.55 : 12.15) * height) / width)
    camera.fov = MathUtils.radToDeg(2 * Math.atan(span / (2 * distance)))
    camera.updateProjectionMatrix()
  }, [width, height, camera])
  useLayoutEffect(() => {
    ref.current.setLookAt(...home, false)
  }, [])
  useImperativeHandle(
    controls,
    () => ({
      reset() {
        ref.current.setLookAt(...home, true)
      },
      zoom(factor) {
        ref.current.dollyTo(ref.current.distance / factor, true)
      },
    }),
    [],
  )
  return (
    <CameraControls
      ref={ref}
      minDistance={8}
      maxDistance={32}
      smoothTime={0.35}
      minPolarAngle={0.28}
      maxPolarAngle={1.5}
      dollySpeed={0.6}
      mouseButtons={{
        left: action.ROTATE,
        right: action.NONE,
        middle: action.NONE,
        wheel: action.DOLLY,
      }}
      touches={{ one: action.TOUCH_ROTATE, two: action.TOUCH_DOLLY, three: action.NONE }}
    />
  )
}

type Labels = RefObject<HTMLDivElement | null>
function Labels3D({ labels, position }: { labels: Labels; position: number }) {
  const point = useRef(new Vector3())
  useFrame(({ camera, size }) => {
    if (!labels.current) return
    const { width, height } = size
    const project = (index: number, offset: number) => {
      const p = point.current.project(camera)
      const node = labels.current!.children[index] as HTMLElement
      const x = ((1 + p.x) * width) / 2,
        y = ((1 - p.y) * height) / 2 + offset
      node.style.transform = `translate3d(${Math.round(x)}px,${Math.round(y)}px,0) translate(-50%,${index === 2 ? '-100%' : '0'})`
      node.style.visibility = p.z > 1 || p.z < -1 ? 'hidden' : 'visible'
    }
    point.current.set(-3.7, -1.7, 0)
    project(0, 0)
    point.current.set(3.7, -1.7, 0)
    project(1, 0)
    path.getPoint(position, point.current)
    point.current.y += 0.94
    project(2, -3)
  })
  return null
}

const Lighting = memo(Studio)
const CameraRig = memo(Rig)
const Effects = memo(function Effects({ low }: { low: boolean }) {
  return (
    <EffectComposer multisampling={low ? 0 : 4}>
      <Bloom
        mipmapBlur
        luminanceThreshold={0.84}
        luminanceSmoothing={0.3}
        intensity={0.45}
        radius={0.64}
      />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
    </EffectComposer>
  )
})

function World({ state, controls, labels }: Props & { labels: Labels }) {
  const [low, setLow] = useState(false)
  const setDpr = useThree((s) => s.setDpr)
  const samples = useRef({ frames: 0, seconds: 0, recoveries: 0 })
  useFrame((_, delta) => {
    if (document.hidden || delta > 1) return
    const sample = samples.current
    sample.seconds += delta
    if (++sample.frames < 60) return
    const fps = sample.frames / sample.seconds
    if (fps < 33 && !low) {
      setLow(true)
      setDpr(Math.min(1, devicePixelRatio))
    } else if (fps > 58 && low && sample.recoveries === 0) {
      sample.recoveries++
      setLow(false)
      setDpr(Math.min(1.5, devicePixelRatio))
    }
    sample.seconds = sample.frames = 0
  })
  const { progress, idle, position } = describeFrame(state)
  return (
    <>
      <CameraRig controls={controls} />
      <Labels3D labels={labels} position={position} />
      <Lighting low={low} />
      {(['Alice', 'Bob'] as const).map((name) => {
        const center = name === state.sender ? 0.32 : 0.91
        const strength = idle ? 0 : Math.exp(-(((progress - center) / 0.065) ** 2))
        return <Platform key={name} name={name} strength={strength} />
      })}
      <Transfer state={state} />
      <Effects low={low} />
    </>
  )
}

export default function Scene(props: Props) {
  const labels = useRef<HTMLDivElement>(null)
  const amount = parseAmount(props.state.amount)
  return (
    <div className="canvas">
      <Canvas
        camera={{ position: [6, 7.85, 17], near: 0.1, far: 120 }}
        dpr={[1, 1.65]}
        gl={{ antialias: false, toneMapping: NoToneMapping, powerPreference: 'high-performance' }}
        fallback={<div className="loading">Enable WebGL 2 to view this scene.</div>}
      >
        <World {...props} labels={labels} />
      </Canvas>
      <div className="labels" ref={labels}>
        {(['Alice', 'Bob'] as const).map((name) => (
          <div key={name} className="tag">
            <strong>
              <i className={name === 'Bob' ? 'silver' : ''} />
              {name}
            </strong>
            <small>{format(props.state.balances[name])} THRU</small>
          </div>
        ))}
        <div
          className="token"
          style={{ opacity: amount && props.state.time / duration < 0.955 ? 1 : 0 }}
        >
          <span>
            <img src="/mark.svg" alt="" />
            {format(amount)} THRU
          </span>
        </div>
      </div>
    </div>
  )
}
