import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, ShaderMaterial, Vector3 } from 'three'
import { audio } from '../../audio/AudioEngine'
import { useExperience } from '../../core/store'
import { world } from '../../core/world'
import { sharedUniforms } from '../../shaders/uniforms'
import { seaHeight } from '../ocean/seaState'
import { createWhalePose } from '../whale/motion'
import type { Zone } from '../environments/zones'
import { swimAmplitude } from '../whale/whaleMaterial'
import { Droplets } from './droplets'
import { createProbes, swimPoint } from './hull'

export const RIPPLES = 16

const vertexShader = /* glsl */ `
uniform float uPointHeight;
attribute vec2 aLook;
attribute vec3 aVelocity;
varying float vAlpha;
varying float vMist;
varying vec2 vStreak;
void main() {
  vMist = step(0.5, aLook.x);
  vec4 mv = viewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float pixels = aLook.x * uPointHeight / max(-mv.z, 0.5);
  // Fast drops smear along their path, as they would on film.
  vec2 motion = (viewMatrix * vec4(aVelocity, 0.0)).xy;
  float speed = length(motion);
  vStreak = speed > 0.01 ? motion / speed * min(speed * 0.13, 0.78) * (1.0 - vMist) : vec2(0.0);
  gl_PointSize = clamp(pixels * (1.0 + length(vStreak) * 2.2), 1.0, 128.0);
  vAlpha = aLook.y * min(pixels, 1.0) * step(-0.5, cameraPosition.y);
}
`

const fragmentShader = /* glsl */ `
uniform float uSunshine;
varying float vAlpha;
varying float vMist;
varying vec2 vStreak;
void main() {
  vec2 c = vec2(gl_PointCoord.x, 1.0 - gl_PointCoord.y) * 2.0 - 1.0;
  float stretch = length(vStreak);
  if (stretch > 0.001) {
    vec2 axis = vStreak / stretch;
    c = vec2(dot(c, axis), dot(c, vec2(-axis.y, axis.x)) * (1.0 + stretch * 2.2));
  }
  float r = length(c);
  if (r > 1.0 || vAlpha <= 0.0) discard;
  float body = vMist > 0.5 ? exp(-r * r * 3.0) * (1.0 - r) : 1.0 - smoothstep(0.2, 1.0, r);
  vec3 color = mix(vec3(0.42, 0.48, 0.55), vec3(0.92, 0.95, 1.0), uSunshine);
  gl_FragColor = vec4(color, body * vAlpha * mix(0.62, 0.2, vMist) / (1.0 + stretch * 0.7));
}
`

/** Spray, sheeting water and surface rings wherever whale skin breaks the sea. */
export function Splashes({ zone }: { zone: Zone }) {
  const model = zone.model!
  const { members } = zone
  const quality = useExperience((s) => s.quality)
  const droplets = useMemo(() => new Droplets(quality === 'low' ? 2200 : 7000), [quality])
  const probes = useMemo(() => createProbes(model), [model])
  const memory = useMemo(
    () =>
      members.map(() => ({
        position: probes.map(() => new Vector3()),
        above: probes.map(() => 0),
        emerged: probes.map(() => -100),
        ready: false,
      })),
    [probes, members],
  )
  const scratch = useMemo(
    () => ({ pose: createWhalePose(), point: new Vector3(), velocity: new Vector3(), side: new Vector3(), forward: new Vector3() }),
    [],
  )
  const ripple = useRef(0)
  const lastSound = useRef(0)
  const frame = useRef(0)
  // Drops and veils shrink with a small animal: at its camera distances the full ones read as snow.
  const grain = Math.min(1, model.length / 10)
  // A whole pod at the surface asks too much of a phone's processor: each animal is looked at every other frame.
  const stride = quality !== 'high' && members.filter((m) => m.surfaces).length > 1 ? 2 : 1

  const geometry = useMemo(() => {
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(droplets.position, 3).setUsage(DynamicDrawUsage))
    g.setAttribute('aLook', new BufferAttribute(droplets.look, 2).setUsage(DynamicDrawUsage))
    g.setAttribute('aVelocity', new BufferAttribute(droplets.velocity, 3).setUsage(DynamicDrawUsage))
    return g
  }, [droplets])
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: { uSunshine: sharedUniforms.uSunshine, uPointHeight: sharedUniforms.uPointHeight },
        transparent: true,
        depthWrite: false,
      }),
    [],
  )
  useEffect(() => () => geometry.dispose(), [geometry])
  useEffect(() => () => material.dispose(), [material])

  useFrame(({ camera }, rawDelta) => {
    const delta = Math.min(rawDelta, 1 / 20)
    const random = droplets.random
    const thinning = quality === 'low' ? 0.4 : 1
    const time = world.time
    let impact = 0

    // Time since an animal was last looked at.
    const span = delta * stride
    frame.current++
    members.forEach((member, index) => {
      if ((index + frame.current) % stride) return
      const pose = zone.pose(index, time, world.surfaceRequest, scratch.pose)
      const state = memory[index]
      scratch.forward.set(0, 0, 1).applyQuaternion(pose.heading)
      const reach = (model.length / 2) * member.scale + 3
      if (pose.position.y < -reach) {
        state.ready = false
        return
      }
      probes.forEach((probe, i) => {
        swimPoint(model, probe.rest, pose.swimPhase, swimAmplitude(model), pose.bend / member.scale, scratch.point)
        scratch.point.multiplyScalar(member.scale).applyQuaternion(pose.quaternion).add(pose.position)
        const p = scratch.point
        const sea = seaHeight(p.x, p.z, time)
        const above = p.y - sea
        const known = state.ready && span > 0
        scratch.velocity.copy(p).sub(state.position[i]).divideScalar(Math.max(span, 1e-3))
        state.position[i].copy(p)
        const before = state.above[i]
        state.above[i] = above
        // A jump this large is a change of schedule, not motion.
        if (!known || scratch.velocity.lengthSq() > 400) return

        const crossed = (before <= 0 && above > 0) || (before > 0 && above <= 0)
        const v = scratch.velocity
        const speed = v.length()
        const width = probe.width * member.scale
        scratch.side.set(p.x - pose.position.x, 0, p.z - pose.position.z)
        scratch.side.addScaledVector(scratch.forward, -scratch.side.dot(scratch.forward)).normalize()

        if (crossed) {
          if (before <= 0) state.emerged[i] = time
          // Water displaced per crossing grows with the speed and the width of the part.
          const violence = Math.abs(v.y) * 1.2 + speed * 0.35
          const count = Math.round((5 + violence * 17) * width * thinning)
          for (let n = 0; n < count; n++) {
            const out = (0.3 + random() * 1.4) * (0.6 + violence * 0.7)
            const upward = (0.4 + random() ** 2 * 2.2) * (0.8 + violence * 1.5)
            droplets.emit(
              p.x + (random() - 0.5) * width * 1.6, sea + random() * 0.15, p.z + (random() - 0.5) * width * 1.6,
              v.x * 0.55 + scratch.side.x * out, upward + Math.max(v.y, 0) * 0.6, v.z * 0.55 + scratch.side.z * out,
              // Mostly drops, with the odd veil of mist hanging over them.
              (n % 23 === 0 ? 0.7 + random() * 0.8 : 0.04 + random() ** 2 * 0.13) * grain, sea,
            )
          }
          const strength = Math.min(0.42, violence * width * 0.16)
          if (strength > 0.05 && random() < 0.45) {
            sharedUniforms.uRipples.value[ripple.current].set(p.x, p.z, time, strength)
            ripple.current = (ripple.current + 1) % RIPPLES
          }
          if (before > 0) impact = Math.max(impact, violence * width)
        } else if (above > 0.15 && time - state.emerged[i] < 8) {
          // Water sheeting off skin that has just come into the air.
          const drips = (1 - (time - state.emerged[i]) / 8) * width * 150 * thinning * span
          for (let n = Math.floor(drips + random()); n > 0; n--) {
            droplets.emit(
              p.x + (random() - 0.5) * width, p.y - random() * 0.2, p.z + (random() - 0.5) * width,
              v.x + scratch.side.x * random() * 0.8, v.y * 0.4 - random() * 0.5, v.z + scratch.side.z * random() * 0.8,
              (0.05 + random() * 0.1) * grain, sea,
            )
          }
        }
      })
      state.ready = true
    })

    if (impact > 0.8 && time - lastSound.current > 0.7) {
      lastSound.current = time
      audio.splash(camera.position.distanceTo(world.whales[members.findIndex((m) => m.surfaces)]), Math.min(1, impact * 0.35))
    }
    droplets.step(delta)
    geometry.getAttribute('position').needsUpdate = true
    geometry.getAttribute('aLook').needsUpdate = true
    geometry.getAttribute('aVelocity').needsUpdate = true
  })

  return <points geometry={geometry} material={material} frustumCulled={false} renderOrder={21} />
}
