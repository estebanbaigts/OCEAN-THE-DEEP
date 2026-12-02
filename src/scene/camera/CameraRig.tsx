import { useFrame, useThree } from '@react-three/fiber'
import gsap from 'gsap'
import { useEffect, useMemo, useRef } from 'react'
import { MathUtils, PerspectiveCamera, Vector3 } from 'three'
import { audio } from '../../audio/AudioEngine'
import { devParams } from '../../core/devParams'
import { useExperience, type CameraMode } from '../../core/store'
import { world } from '../../core/world'
import { NARRATION } from '../../narrative/script'
import { INTRO_DURATION, INTRO_START_TIME } from '../../narrative/timing'
import { BODY_LENGTH } from '../whale/anatomy'
import { createWhalePose, whalePose, type WhalePose } from '../whale/motion'
import { useCameraInput } from './useCameraInput'
import { SHOTS } from './shots'
import { orbitBlend, sampleTrack, type Key } from './track'

/** Keyframes of the opening film, composed around where the whale will be. */
function composeIntro() {
  const pose = createWhalePose()
  whalePose(INTRO_START_TIME + INTRO_DURATION - 2, pose)
  const local = (x: number, y: number, z: number) => new Vector3(x, y, z).applyQuaternion(pose.heading).add(pose.position)
  const hero = local(27, -2.5, 8)
  const meeting = local(0, 0, 3)
  const forward = meeting.clone().sub(hero).setY(0).normalize()
  const at = (back: number, height: number) => hero.clone().addScaledVector(forward, -back).setY(height)
  const ahead = (distance: number, height: number) => hero.clone().addScaledVector(forward, distance).setY(height)
  const positions: Key[] = [
    { t: 0, v: at(26, 5.2) },
    { t: 7, v: at(20, 2.6) },
    { t: 10.2, v: at(16, 0.9) },
    { t: 11.6, v: at(13, -1.8) },
    { t: 16, v: at(7, -11) },
    { t: 22, v: at(0, hero.y) },
    { t: INTRO_DURATION, v: at(-0.8, hero.y) },
  ]
  const targets: Key[] = [
    { t: 0, v: ahead(60, 4) },
    { t: 7, v: ahead(55, 0) },
    { t: 10.2, v: ahead(30, -5) },
    { t: 11.6, v: ahead(24, -3) },
    { t: 16, v: ahead(30, -9) },
    { t: 21, v: meeting },
    { t: INTRO_DURATION, v: meeting },
  ]
  return { positions, targets }
}

/** Vertical field of view that preserves most of a 16:10 composition on narrower screens. */
function framedFov(fov: number, aspect: number) {
  const stretch = Math.max(1, 1.6 / aspect) ** 0.8
  return MathUtils.radToDeg(2 * Math.atan(Math.tan(MathUtils.degToRad(fov) / 2) * stretch))
}

/** Keeps a free viewpoint out of the animal's body. */
function repel(position: Vector3, pose: WhalePose, scratch: Vector3) {
  scratch.copy(position).sub(pose.position).applyQuaternion(pose.quaternion.clone().invert())
  const along = MathUtils.clamp(scratch.z, -BODY_LENGTH / 2, BODY_LENGTH / 2)
  const radial = Math.hypot(scratch.x, scratch.y, scratch.z - along)
  if (radial >= 4.6) return
  scratch.set(scratch.x, scratch.y, scratch.z - along).setLength(4.6)
  scratch.z += along
  position.copy(scratch.applyQuaternion(pose.quaternion).add(pose.position))
}

export function CameraRig() {
  const camera = useThree((s) => s.camera) as PerspectiveCamera
  const size = useThree((s) => s.size)
  const input = useCameraInput()
  const intro = useMemo(composeIntro, [])
  const state = useRef({
    mode: null as CameraMode | 'intro' | null,
    shot: devParams.shot ?? 0,
    shotTime: devParams.shotTime ?? 0,
    blend: { value: 1 },
    from: new Vector3(),
    fromLook: new Vector3(),
    look: new Vector3(0, -20, 0),
    observer: new Vector3(),
    free: new Vector3(),
    /** Unknown until the first frame, so that loading never counts as a crossing. */
    wasUnder: null as boolean | null,
    depthClock: 0,
    panelShift: 0,
  })
  const v = useMemo(
    () => ({ pose: createWhalePose(), position: new Vector3(), look: new Vector3(), a: new Vector3(), b: new Vector3() }),
    [],
  )

  const startBlend = (seconds: number) => {
    const s = state.current
    s.from.copy(camera.position)
    s.fromLook.copy(s.look)
    s.blend.value = 0
    gsap.killTweensOf(s.blend)
    gsap.to(s.blend, { value: 1, duration: seconds, ease: 'power2.inOut' })
  }

  const setShot = (index: number) => {
    const s = state.current
    s.shot = index % SHOTS.length
    s.shotTime = 0
    startBlend(6)
    useExperience.getState().setCaption(NARRATION.shots[s.shot])
  }

  useEffect(() => () => void gsap.killTweensOf(state.current.blend), [])

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 1 / 20)
    const s = state.current
    const store = useExperience.getState()
    const pose = whalePose(world.time, v.pose)
    const toWorld = (local: Vector3, out: Vector3) => out.copy(local).applyQuaternion(pose.heading).add(pose.position)
    const mode = store.phase === 'experience' ? store.cameraMode : 'intro'
    const { position, look } = v
    let fov = 46

    if (mode !== s.mode) {
      const previous = s.mode
      s.mode = mode
      if (previous !== null && mode !== 'intro') startBlend(previous === 'intro' || mode === 'surface' ? 6 : 3.2)
      if (mode === 'observe') toWorld(v.a.set(19, -6, 26), s.observer)
      if (mode === 'free') {
        s.free.copy(camera.position)
        input.aim(v.a.copy(s.look).sub(camera.position))
      }
      if (mode === 'surface') input.aim(v.a.set(1, -0.04, 0.25))
      if (mode === 'follow') input.resetOrbit()
      if (previous !== null) store.setCaption(mode === 'cinematic' ? NARRATION.shots[s.shot] : null)
    }

    if (mode === 'intro') {
      const t = world.intro * INTRO_DURATION
      sampleTrack(intro.positions, t, position)
      sampleTrack(intro.targets, t, look)
      // Once the animal arrives, the lens starts to follow it.
      look.lerp(v.a.set(0, 0, 3).applyQuaternion(pose.heading).add(pose.position), MathUtils.smoothstep(t, 20, 26))
      if (store.phase === 'gate') position.copy(intro.positions[0].v)
      fov = 48
    } else if (mode === 'cinematic') {
      if (!devParams.freeze) s.shotTime += delta
      if (s.shotTime > SHOTS[s.shot].duration) setShot(s.shot + 1)
      const shot = SHOTS[s.shot]
      const p = MathUtils.smoothstep(s.shotTime / shot.duration, -0.15, 1.15)
      toWorld(v.a.lerpVectors(shot.from, shot.to, p), position)
      toWorld(v.a.lerpVectors(shot.lookFrom, shot.lookTo, p), look)
      fov = shot.fov
    } else if (mode === 'follow') {
      const { azimuth, elevation, distance } = input.orbit
      v.a.set(
        Math.cos(elevation) * Math.sin(azimuth) * distance,
        Math.sin(elevation) * distance,
        Math.cos(elevation) * Math.cos(azimuth) * distance,
      )
      toWorld(v.a, position)
      toWorld(v.a.set(0, 0, 0.5), look)
    } else if (mode === 'observe') {
      if (s.observer.distanceTo(pose.position) > 95) {
        toWorld(v.a.set(19, -6, 34), s.observer)
        startBlend(7)
      }
      position.copy(s.observer)
      position.y += Math.sin(world.time * 0.31) * 0.25
      look.copy(pose.position)
      fov = 52
    } else if (mode === 'free') {
      input.move(s.free, delta)
      s.free.y = MathUtils.clamp(s.free.y, -70, -1.2)
      repel(s.free, pose, v.b)
      position.copy(s.free)
      input.direction(look).multiplyScalar(20).add(position)
      fov = 55
    } else {
      position.set(pose.position.x + 24, 3.4 + Math.sin(world.time * 0.8) * 0.35, pose.position.z + 18)
      input.direction(look).multiplyScalar(40).add(position)
      fov = 52
    }

    if (mode !== 'intro' && mode !== 'free' && mode !== 'surface') position.y = Math.min(position.y, -1.4)

    if (s.blend.value < 1 && mode !== 'intro') {
      const t = s.blend.value
      orbitBlend(s.from, position, pose.position, t, v.b)
      position.copy(v.b)
      look.lerpVectors(s.fromLook, look, t)
    }

    // Gentle handheld drift, as a diver would hold a camera.
    const sway = mode === 'free' ? 0 : 1
    position.x += Math.sin(world.time * 0.37) * 0.12 * sway
    position.y += Math.sin(world.time * 0.49 + 1.4) * 0.09 * sway

    camera.position.copy(position)
    s.look.copy(look)
    camera.lookAt(look)
    // Shots are composed for widescreen: widen the lens on squarer screens so the animal stays in frame.
    const aspectFov = framedFov(fov, camera.aspect)
    camera.fov = MathUtils.damp(camera.fov, aspectFov, 2.5, delta)
    // Slide the frame so the species notes never sit on top of the animal.
    const wantShift = store.speciesOpen && store.phase === 'experience' && size.width > 900 ? 170 : 0
    s.panelShift = MathUtils.damp(s.panelShift, wantShift, 2.2, delta)
    if (s.panelShift > 0.5) camera.setViewOffset(size.width, size.height, s.panelShift, 0, size.width, size.height)
    else if (camera.view?.enabled) camera.clearViewOffset()
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()

    const under = camera.position.y < 0
    if (s.wasUnder !== null && under !== s.wasUnder) document.dispatchEvent(new CustomEvent('ocean:crossing'))
    s.wasUnder = under
    s.depthClock += rawDelta
    if (s.depthClock > 0.2) {
      s.depthClock = 0
      store.setDepth(-camera.position.y)
    }
    v.a.copy(pose.position).project(camera)
    audio.update(camera.position, camera.position.distanceTo(pose.position), v.a.z < 1 ? v.a.x * 0.6 : 0)
  }, -1)

  return null
}
