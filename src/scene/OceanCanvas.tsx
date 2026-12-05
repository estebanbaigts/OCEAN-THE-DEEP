import { Canvas } from '@react-three/fiber'
import { Suspense } from 'react'
import { NoToneMapping } from 'three'
import { QUALITY } from '../core/quality'
import { world } from '../core/world'
import { useExperience } from '../core/store'
import { CameraRig } from './camera/CameraRig'
import { Clock } from './Clock'
import { Backdrop } from './environment/Backdrop'
import { WaterSurface } from './environment/WaterSurface'
import { environment } from './environments/registry'
import { OceanSystem } from './ocean/OceanSystem'
import { RenderPipeline } from './render/RenderPipeline'
import { SceneBoundary } from './SceneBoundary'
import { ZoneWatch } from './ZoneWatch'

export function OceanCanvas() {
  const quality = useExperience((s) => s.quality)
  const zone = useExperience((s) => s.zone)
  const Scene = environment(zone).Scene!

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
      <SceneBoundary
        key={zone}
        onFail={() => {
          // A zone that never showed has not been watched.
          world.arrivedAt = -Infinity
          useExperience.getState().reportReady(zone)
        }}
      >
        <Suspense fallback={null}>
          <Scene />
          <ZoneWatch zone={zone} />
        </Suspense>
      </SceneBoundary>
      <RenderPipeline />
    </Canvas>
  )
}
