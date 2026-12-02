import { useGLTF, useTexture } from '@react-three/drei'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useDeferredValue, useEffect, useMemo, useRef } from 'react'
import { BufferGeometry, Group, Mesh, NoColorSpace, Quaternion, SRGBColorSpace, Vector3, type Texture } from 'three'
import { smoothstep } from '../../core/math'
import { QUALITY } from '../../core/quality'
import { useExperience } from '../../core/store'
import { world } from '../../core/world'
import { sharedUniforms } from '../../shaders/uniforms'
import { BODY_LENGTH, BODY_RADIUS } from './anatomy'
import { createWhalePose } from './motion'
import { memberPose, POD } from './pod'
import { surfaceLift } from './surfacing'
import { createSwimUniforms, createWhaleMaterial } from './whaleMaterial'

const asset = (name: string) => `${import.meta.env.BASE_URL}models/blue-whale/${name}`
const LOD_URLS = [asset('lod0.glb'), asset('lod1.glb'), asset('lod2.glb')]
const ALONG_BODY = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2)

interface Level {
  body: BufferGeometry
  eyes: BufferGeometry | null
}

function useLevels(): Level[] {
  const files = useGLTF(LOD_URLS)
  return useMemo(
    () =>
      files.map(({ scene }) => {
        const find = (name: string) => {
          const object = scene.getObjectByName(name)
          let geometry: BufferGeometry | null = null
          object?.traverse((o) => {
            if (o instanceof Mesh) geometry ??= o.geometry as BufferGeometry
          })
          const found = geometry as BufferGeometry | null
          if (found && !found.getAttribute('aFlipper')) {
            found.setAttribute('aFlipper', found.getAttribute('uv1'))
            found.computeBoundingSphere()
            // The vertex shader moves the tail outside the rest pose.
            found.boundingSphere!.radius *= 1.2
          }
          return found
        }
        return { body: find('body')!, eyes: find('eyes') }
      }),
    [files],
  )
}

function prepare(textures: Texture[]) {
  const [albedo, normal] = textures
  for (const texture of textures) {
    texture.flipY = false
    texture.anisotropy = 8
  }
  albedo.colorSpace = SRGBColorSpace
  normal.colorSpace = NoColorSpace
}

function Whale({ index, levels, albedo, normalMap }: { index: number; levels: Level[]; albedo: Texture; normalMap: Texture }) {
  const member = POD[index]
  const group = useRef<Group>(null)
  const meshes = useRef<(Group | null)[]>([])
  const swim = useMemo(createSwimUniforms, [])
  const pose = useMemo(createWhalePose, [])
  const forward = useMemo(() => new Vector3(), [])
  const material = useMemo(() => createWhaleMaterial(swim, albedo, normalMap, member.youth), [swim, albedo, normalMap, member])
  const eyeMaterial = useMemo(() => createWhaleMaterial(swim, albedo, normalMap, member.youth, true), [swim, albedo, normalMap, member])
  useEffect(
    () => () => {
      material.dispose()
      eyeMaterial.dispose()
    },
    [material, eyeMaterial],
  )

  useFrame(({ camera }) => {
    memberPose(index, world.time, world.surfaceRequest, pose)
    world.whales[index].copy(pose.position)
    sharedUniforms.uWhales.value[index].set(pose.position.x, pose.position.y, pose.position.z, (BODY_LENGTH / 2) * member.scale)
    swim.uSwimPhase.value = pose.swimPhase
    swim.uBend.value = pose.bend
    if (member.surfaces) {
      const lift = surfaceLift(world.time, world.surfaceRequest)
      forward.set(0, 0, 1).applyQuaternion(pose.heading)
      sharedUniforms.uWake.value.set(pose.position.x, pose.position.z, Math.atan2(forward.x, forward.z), smoothstep(0.86, 1, lift))
    }
    const node = group.current
    if (!node) return
    node.position.copy(pose.position)
    node.quaternion.copy(pose.quaternion)
    node.updateMatrixWorld()
    swim.uOrientation.value.setFromMatrix4(node.matrixWorld).multiplyScalar(1 / member.scale)
    // Level of detail follows apparent size.
    const apparent = camera.position.distanceTo(pose.position) / (BODY_LENGTH * member.scale)
    const [near, far] = QUALITY[useExperience.getState().quality].lodDistances
    const level = apparent < near ? 0 : apparent < far ? 1 : 2
    meshes.current.forEach((m, i) => m && (m.visible = i === level))
  }, -0.5)

  const select = (event: ThreeEvent<MouseEvent>) => {
    // A drag that ends on an animal is camera movement, not a selection.
    if (event.delta > 6 || useExperience.getState().phase !== 'experience') return
    event.stopPropagation()
    useExperience.getState().follow(member.id)
  }
  const hover = (over: boolean) => {
    if (useExperience.getState().phase === 'experience') document.body.style.cursor = over ? 'pointer' : ''
  }

  return (
    <group ref={group} scale={member.scale}>
      {levels.map((level, i) => (
        <group key={i} ref={(node) => void (meshes.current[i] = node)} visible={i === 1}>
          <mesh geometry={level.body} material={material} />
          {level.eyes && <mesh geometry={level.eyes} material={eyeMaterial} />}
        </group>
      ))}
      {/* Raycast proxy: far cheaper than the skin, and stable while the body undulates. */}
      <mesh quaternion={ALONG_BODY} onClick={select} onPointerOver={() => hover(true)} onPointerOut={() => hover(false)}>
        <capsuleGeometry args={[BODY_RADIUS, BODY_LENGTH - BODY_RADIUS * 2, 2, 8]} />
        <meshBasicMaterial visible={false} />
      </mesh>
    </group>
  )
}

/** A mother, her calf and three companions, all sharing one set of geometry and textures. */
export function WhalePod() {
  const quality = useExperience((s) => s.quality)
  // Deferred: the current textures stay on screen while another set downloads.
  const suffix = useDeferredValue(QUALITY[quality].textureSuffix)
  const levels = useLevels()
  const urls = useMemo(() => [asset(`albedo${suffix}.jpg`), asset(`normal${suffix}.jpg`)], [suffix])
  const [albedo, normalMap] = useTexture(urls, (t) => prepare(t as Texture[]))
  useEffect(
    () => () => {
      albedo.dispose()
      normalMap.dispose()
    },
    [albedo, normalMap],
  )
  return (
    <>
      {POD.map((member, index) => (
        <Whale key={member.id} index={index} levels={levels} albedo={albedo} normalMap={normalMap} />
      ))}
    </>
  )
}

useGLTF.preload(LOD_URLS)
