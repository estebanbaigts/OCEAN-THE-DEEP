import { useGLTF, useTexture } from '@react-three/drei'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { BufferGeometry, Group, Mesh, NoColorSpace, Quaternion, SRGBColorSpace, Vector3, type Texture } from 'three'
import { smoothstep } from '../../core/math'
import { QUALITY } from '../../core/quality'
import { useExperience } from '../../core/store'
import { world } from '../../core/world'
import { sharedUniforms } from '../../shaders/uniforms'
import type { Zone } from '../environments/zones'
import type { WhaleModel } from './anatomy'
import { createFeeding, feeding } from './feeding'
import { createWhalePose } from './motion'
import { surfaceLift } from './surfacing'
import { createSwimUniforms, createWhaleMaterial, swimAmplitude } from './whaleMaterial'

const urls = ({ folder }: WhaleModel, names: string[]) => names.map((name) => `${import.meta.env.BASE_URL}models/${folder}/${name}`)
export const lodUrls = (model: WhaleModel) => urls(model, ['lod0.glb', 'lod1.glb', 'lod2.glb'])
const ALONG_BODY = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2)

interface Level {
  body: BufferGeometry
  eyes: BufferGeometry | null
}

function useLevels(model: WhaleModel): Level[] {
  const files = useGLTF(lodUrls(model))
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
        const body = find('body')!
        // Only the body has a mouth to open.
        const jaws = body.getAttribute('uv2')
        if (jaws) body.setAttribute('aJaw', jaws)
        return { body, eyes: find('eyes') }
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

interface WhaleProps {
  zone: Zone
  index: number
  levels: Level[]
  albedo: Texture
  normalMap: Texture
}

function Whale({ zone, index, levels, albedo, normalMap }: WhaleProps) {
  const member = zone.members[index]
  const model = zone.model
  const group = useRef<Group>(null)
  const meshes = useRef<(Group | null)[]>([])
  const swim = useMemo(() => createSwimUniforms(model), [model])
  const pose = useMemo(createWhalePose, [])
  const forward = useMemo(() => new Vector3(), [])
  const meal = useMemo(createFeeding, [])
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
    zone.pose(index, world.time, world.surfaceRequest, pose, world.feedRequest)
    if (member.feeds) {
      const { gape, wave, amount, calm } = feeding(world.time, world.feedRequest, meal)
      swim.uFeed.value.set(gape, wave, amount)
      swim.uSwimAmplitude.value = swimAmplitude(model) * (1 - 0.7 * calm)
    }
    world.whales[index].copy(pose.position)
    sharedUniforms.uWhales.value[index].set(pose.position.x, pose.position.y, pose.position.z, (model.length / 2) * member.scale)
    swim.uSwimPhase.value = pose.swimPhase
    swim.uBend.value = pose.bend
    // The sea carries a single wake: that of the first animal that surfaces.
    if (index === zone.members.findIndex((m) => m.surfaces)) {
      const lift = zone.surfacing?.lift(index, world.time, world.surfaceRequest) ?? surfaceLift(world.time, world.surfaceRequest)
      forward.set(0, 0, 1).applyQuaternion(pose.heading)
      // The wake was drawn for a 25 m animal.
      sharedUniforms.uWakeScale.value = model.length / 25
      sharedUniforms.uWake.value.set(pose.position.x, pose.position.z, Math.atan2(forward.x, forward.z), smoothstep(0.86, 1, lift))
    }
    const node = group.current
    if (!node) return
    node.position.copy(pose.position)
    node.quaternion.copy(pose.quaternion)
    node.updateMatrixWorld()
    swim.uOrientation.value.setFromMatrix4(node.matrixWorld).multiplyScalar(1 / member.scale)
    // Level of detail follows apparent size.
    const apparent = camera.position.distanceTo(pose.position) / (model.length * member.scale)
    const [near, far] = QUALITY[useExperience.getState().quality].lodDistances
    const level = apparent < near ? 0 : apparent < far ? 1 : 2
    meshes.current.forEach((m, i) => m && (m.visible = i === level))
  }, -0.5)

  const select = (event: ThreeEvent<MouseEvent>) => {
    // A drag that ends on an animal is camera movement, not a selection.
    const { phase, uiIdle } = useExperience.getState()
    // While the controls are away, a first tap only brings them back (useTouchInterface).
    if (event.delta > 6 || phase !== 'experience' || uiIdle) return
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
        <capsuleGeometry args={[model.radius, model.length - model.radius * 2, 2, 8]} />
        <meshBasicMaterial visible={false} />
      </mesh>
    </group>
  )
}

/** The animals of a zone, all sharing one set of geometry and textures. */
export function WhalePod({ zone }: { zone: Zone }) {
  const model = zone.model
  const levels = useLevels(model)
  const [albedo, normalMap] = useTexture(urls(model, ['albedo.jpg', 'normal.jpg']), (t) => prepare(t as Texture[]))
  useEffect(
    () => () => {
      albedo.dispose()
      normalMap.dispose()
    },
    [albedo, normalMap],
  )
  return (
    <>
      {zone.members.map((member, index) => (
        <Whale key={member.id} zone={zone} index={index} levels={levels} albedo={albedo} normalMap={normalMap} />
      ))}
    </>
  )
}
