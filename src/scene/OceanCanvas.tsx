import { PerformanceMonitor } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { Suspense, useEffect, useState } from 'react'
import { NoToneMapping } from 'three'
import { QUALITY } from '../core/quality'
import { useExperience } from '../core/store'
import { CameraRig } from './camera/CameraRig'
import { Clock } from './Clock'
import { PostProcessing } from './effects/PostProcessing'
import { Backdrop } from './environment/Backdrop'
import { WaterSurface } from './environment/WaterSurface'
import { ACTIVE_ENVIRONMENT } from './environments/registry'

export function OceanCanvas() {
  const quality = useExperience((s) => s.quality)
  const maxDpr = QUALITY[quality].maxDpr
  const [scale, setScale] = useState(1)
  useEffect(() => setScale(1), [quality])
  const Scene = ACTIVE_ENVIRONMENT.Scene!
  const dpr = Math.max(0.65, Math.min(window.devicePixelRatio, maxDpr) * scale)

  return (
    <Canvas
      dpr={dpr}
      camera={{ fov: 46, near: 0.2, far: 1400, position: [0, 5, 40] }}
      gl={{ antialias: false, powerPreference: 'high-performance', toneMapping: NoToneMapping }}
    >
      <PerformanceMonitor
        onDecline={() => setScale((s) => Math.max(0.6, s - 0.15))}
        onIncline={() => setScale((s) => Math.min(1, s + 0.1))}
      />
      <Clock />
      <CameraRig />
      <Backdrop />
      <WaterSurface />
      <Suspense fallback={null}>
        <Scene />
      </Suspense>
      <PostProcessing />
    </Canvas>
  )
}
