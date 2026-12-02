import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Group, Quaternion, Vector3 } from 'three'
import { QUALITY } from '../../core/quality'
import { useExperience } from '../../core/store'
import { world } from '../../core/world'
import { sharedUniforms } from '../../shaders/uniforms'
import { BODY_LENGTH } from './anatomy'
import { findExternalModel } from './externalModel'
import { ExternalWhale } from './ExternalWhale'
import { ModelBoundary } from './ModelBoundary'
import { createWhalePose, whalePose } from './motion'
import { createBlueWhaleGeometry } from './whaleGeometry'
import { createSwimUniforms, createWhaleMaterial } from './whaleMaterial'

const PROXY_ROTATION = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2)

function ProceduralWhale({ swim }: { swim: ReturnType<typeof createSwimUniforms> }) {
  const quality = useExperience((s) => s.quality)
  const geometry = useMemo(() => createBlueWhaleGeometry(...QUALITY[quality].bodySegments), [quality])
  const material = useMemo(() => createWhaleMaterial(swim), [swim])
  useEffect(() => () => geometry.dispose(), [geometry])
  useEffect(() => () => material.dispose(), [material])
  return <mesh geometry={geometry} material={material} />
}

export function BlueWhale() {
  const group = useRef<Group>(null)
  const swim = useMemo(() => createSwimUniforms(), [])
  const pose = useMemo(createWhalePose, [])
  const [modelUrl, setModelUrl] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    findExternalModel('blue-whale').then((url) => alive && setModelUrl(url))
    return () => {
      alive = false
    }
  }, [])

  useFrame(() => {
    whalePose(world.time, pose)
    world.whalePosition.copy(pose.position)
    sharedUniforms.uWhalePos.value.copy(pose.position)
    swim.uSwimPhase.value = pose.swimPhase
    swim.uBend.value = pose.bend
    group.current?.position.copy(pose.position)
    group.current?.quaternion.copy(pose.quaternion)
  })

  const select = (event: ThreeEvent<MouseEvent>) => {
    // A drag that ends on the animal is camera movement, not a selection.
    if (event.delta > 6 || useExperience.getState().phase !== 'experience') return
    event.stopPropagation()
    useExperience.getState().followWhale()
  }
  const hover = (over: boolean) => {
    if (useExperience.getState().phase === 'experience') document.body.style.cursor = over ? 'pointer' : ''
  }

  return (
    <group ref={group}>
      {modelUrl ? (
        <ModelBoundary fallback={<ProceduralWhale swim={swim} />}>
          <Suspense fallback={<ProceduralWhale swim={swim} />}>
            <ExternalWhale url={modelUrl} swim={swim} />
          </Suspense>
        </ModelBoundary>
      ) : (
        <ProceduralWhale swim={swim} />
      )}
      {/* Raycast proxy: cheaper than the skin and stable while the body undulates. */}
      <mesh quaternion={PROXY_ROTATION} onClick={select} onPointerOver={() => hover(true)} onPointerOut={() => hover(false)}>
        <capsuleGeometry args={[2.2, BODY_LENGTH - 4.4, 4, 12]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
      </mesh>
    </group>
  )
}
