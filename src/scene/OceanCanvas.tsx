import { Canvas } from '@react-three/fiber'
import { Suspense } from 'react'
import { NoToneMapping } from 'three'
import { QUALITY } from '../core/quality'
import { useExperience } from '../core/store'
import { CameraRig } from './camera/CameraRig'
import { Clock } from './Clock'
import { Backdrop } from './environment/Backdrop'
import { WaterSurface } from './environment/WaterSurface'
import { ACTIVE_ENVIRONMENT } from './environments/registry'
import { OceanSystem } from './ocean/OceanSystem'
import { RenderPipeline } from './render/RenderPipeline'
import { SceneBoundary } from './SceneBoundary'

export function OceanCanvas() {
  const quality = useExperience((s) => s.quality)
  const Scene = ACTIVE_ENVIRONMENT.Scene!

  return (
    <Canvas
      dpr={Math.min(window.devicePixelRatio, QUALITY[quality].maxDpr)}
      camera={{ fov: 46, near: 0.2, far: 1600, position: [0, 5, 40] }}
      gl={{ antialias: false, powerPreference: 'high-performance', toneMapping: NoToneMapping, stencil: false }}
    >
      <Clock />
      <OceanSystem />
      <CameraRig />
      <Backdrop />
      <WaterSurface />
      <SceneBoundary>
        <Suspense fallback={null}>
          <Scene />
        </Suspense>
      </SceneBoundary>
      <RenderPipeline />
    </Canvas>
  )
}
