import { useEffect, useMemo } from 'react'
import { AdditiveBlending, BufferAttribute, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, ShaderMaterial } from 'three'
import { QUALITY } from '../../core/quality'
import { seeded } from '../../core/random'
import { useExperience } from '../../core/store'
import { lampGlsl } from '../../shaders/lamp'
import { midwaterGlsl } from '../../shaders/midwater'
import { sharedUniforms } from '../../shaders/uniforms'
import { ABYSS_FLOOR } from '../whale/deep'
import { createJellyfish } from './Jellyfish'

const BOX = 36
/** Placed where the cinematic shots look: x, height above the floor of the dive, z, size, hue. */
const HEROES = [
  [3.2, -1.4, 2.5, 2.1, 0.2],
  [-4.5, 2.6, -2, 1.3, 0.65],
  [1.5, 3.4, -7.5, 1.0, 0.9],
  [-2, -3.8, 7, 0.8, 0.3],
]
/** Met on the way down: the same, but the height is a place in the repeating slice of mid-water. Kept clear of the lens, or one would hide the whale. */
const LAYER = [
  [5, 2, -3, 1.1, 0.65],
  [-5, 10, 1, 0.8, 0.2],
  [2, 19, 6, 1.3, 0.9],
  [-6, 28, -5, 1.0, 0.3],
  [6, 33, 4, 0.7, 0.2],
  [-3, 42, 5, 1.2, 0.65],
  [4, 49, -6, 0.9, 0.2],
]
/** Metres of that slice. */
const SLICE = 54

const vertexShader = /* glsl */ `
uniform float uTime;
attribute float aTail;
attribute vec4 aPlace; // x, y, z, size
attribute vec3 aTrait; // phase, hue, kind (0 drifting, 1 anchored, 2 mid-water)
varying vec3 vNormalW;
varying vec3 vWorld;
varying vec3 vLocal;
varying float vTail;
varying float vLamp;
varying vec2 vTrait;
varying float vKeep;

void main() {
  float beat = uTime * (1.1 + aTrait.x * 0.5) + aTrait.x * 6.28;
  float squeeze = sin(beat);
  vec3 p = position;
  vLocal = position;
  if (aTail == 0.0) {
    p.xz *= 1.0 - 0.2 * squeeze * (1.0 - p.y);
    p.y *= 1.0 + 0.18 * squeeze;
  } else {
    p.xz *= 1.0 - 0.2 * sin(beat - aTail * 2.0);
    p.x += sin(beat * 0.7 - aTail * 5.0 + p.z * 9.0) * 0.16 * aTail;
    p.z += cos(beat * 0.6 - aTail * 4.0 + p.x * 9.0) * 0.16 * aTail;
    p.y *= 0.8 + fract(aTrait.x * 7.0) * 1.1;
  }
  // No two bells alike: some tall as thimbles, some flat as saucers.
  float tall = 0.65 + fract(aTrait.x * 13.0) * 0.85;
  if (aTail == 0.0) p.y *= tall;
  // Each leans its own way.
  float lean = (aTrait.x - 0.5) * 1.1;
  mat2 tilt = mat2(cos(lean), sin(lean), -sin(lean), cos(lean));
  p.xy = tilt * p.xy;
  vec3 n = normal;
  n.xy = tilt * n.xy;

  vec3 bob = vec3(0.0, sin(uTime * 0.19 + aTrait.x * 17.0) * 0.5 + squeeze * 0.08, 0.0);
  vec3 drifting = aPlace.xyz + vec3(0.07, 0.015, 0.045) * uTime;
  drifting = mod(drifting - cameraPosition + ${(BOX / 2).toFixed(1)}, ${BOX.toFixed(1)}) + cameraPosition - ${(BOX / 2).toFixed(1)};
  vec3 centre = aTrait.z < 0.5 ? drifting : vec3(0.0, -${ABYSS_FLOOR.toFixed(1)}, 0.0) + aPlace.xyz;
  if (aTrait.z > 1.5) centre.y = sliceHeight(aPlace.y, ${SLICE.toFixed(1)});
  centre += bob;
  vec3 w = centre + p * aPlace.w;
  vWorld = w;
  vNormalW = n;
  vTail = aTail;
  vTrait = aTrait.xy;
  // Drifters and mid-water ones fade out before they wrap; the anchored ones only fade with the water.
  vKeep = aTrait.z < 0.5 ? 1.0 - smoothstep(13.0, ${(BOX / 2).toFixed(1)}, distance(centre, cameraPosition))
    : aTrait.z > 1.5 ? sliceKeep(centre.y, ${SLICE.toFixed(1)}) * smoothstep(5.0, 11.0, distance(centre, cameraPosition)) : 1.0;
  vec4 mv = viewMatrix * vec4(w, 1.0);
  vLamp = lampAt(mv.xyz);
  gl_Position = projectionMatrix * mv;
}
`

const fragmentShader = /* glsl */ `
uniform float uTime;
varying vec3 vNormalW;
varying vec3 vWorld;
varying vec3 vLocal;
varying float vTail;
varying float vLamp;
varying vec2 vTrait;
varying float vKeep;

void main() {
  vec3 ray = vWorld - cameraPosition;
  float dist = length(ray);
  float fade = smoothstep(1.2, 3.5, dist) * exp(-dist * 0.045) * vKeep;
  vec3 glow = vTrait.y < 0.5 ? vec3(0.03, 0.55, 1.0) : vTrait.y < 0.8 ? vec3(0.05, 1.0, 0.75) : vec3(0.38, 0.24, 1.0);
  vec3 color;
  if (vTail > 0.0) {
    // Light runs down the tentacles.
    float run = pow(0.5 + 0.5 * sin(vTail * 11.0 - uTime * 2.6 + vTrait.x * 30.0), 10.0);
    color = glow * (0.09 + 0.8 * run) * (1.0 - vTail * 0.85) + vec3(0.2, 0.25, 0.3) * vLamp * 0.12;
  } else {
    float edge = 1.0 - abs(dot(normalize(vNormalW), -ray / dist));
    float rim = 1.0 - clamp(vLocal.y * 2.4, 0.0, 1.0); // 0 on the crown, 1 at the margin
    float angle = atan(vLocal.z, vLocal.x);
    float canal = pow(abs(cos(angle * 4.0)), 60.0) * smoothstep(0.15, 0.7, rim);
    float margin = smoothstep(0.72, 0.9, rim);
    float lamps = margin * pow(max(cos(angle * 22.0), 0.0), 6.0);
    float wave = exp(-pow((rim - fract(uTime * 0.28 + vTrait.x) * 1.8 + 0.3) * 5.0, 2.0));
    color = glow * (0.025 + 0.3 * edge * edge * edge + canal * (0.14 + 0.7 * wave) + margin * 0.12 + lamps * (1.4 + 2.2 * wave) + 0.12 * wave);
    // Under the lamp the body shows the deep red that no daylight down here would reveal.
    float heart = smoothstep(0.25, 0.95, 1.0 - rim) * (1.0 - edge * 0.5);
    heart *= 1.0 - smoothstep(0.1, 0.55, ray.y / dist); // not seen from beneath, through the open bell
    color += vec3(0.5, 0.02, 0.04) * heart * (0.06 + vLamp * 0.55);
  }
  gl_FragColor = vec4(color * fade, 1.0);
}
`

/** Jellyfish that make their own light: some composed along the dive and at its end, the others drifting about the lens. */
export function GlowJellies() {
  const count = Math.round(QUALITY[useExperience((s) => s.quality)].jellyfish * 1.2)
  const geometry = useMemo(() => {
    const random = seeded(91)
    const shape = createJellyfish()
    const g = new InstancedBufferGeometry()
    g.setIndex(shape.index)
    g.setAttribute('position', new BufferAttribute(new Float32Array(shape.positions), 3))
    g.setAttribute('normal', new BufferAttribute(new Float32Array(shape.normals), 3))
    g.setAttribute('aTail', new BufferAttribute(new Float32Array(shape.tails), 1))
    const placed = [...HEROES, ...LAYER]
    const total = placed.length + count
    const place = new Float32Array(total * 4)
    const trait = new Float32Array(total * 3)
    for (let i = 0; i < total; i++) {
      const hero = placed[i]
      place.set(hero?.slice(0, 4) ?? [random() * BOX, random() * BOX, random() * BOX, 0.25 + random() ** 2 * 0.6], i * 4)
      trait.set([random(), hero?.[4] ?? random(), !hero ? 0 : i < HEROES.length ? 1 : 2], i * 3)
    }
    g.setAttribute('aPlace', new InstancedBufferAttribute(place, 4))
    g.setAttribute('aTrait', new InstancedBufferAttribute(trait, 3))
    g.instanceCount = total
    return g
  }, [count])
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: lampGlsl + midwaterGlsl + vertexShader,
        fragmentShader,
        uniforms: { ...sharedUniforms },
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        blending: AdditiveBlending,
      }),
    [],
  )
  useEffect(() => () => geometry.dispose(), [geometry])
  useEffect(() => () => material.dispose(), [material])
  return <mesh geometry={geometry} material={material} frustumCulled={false} />
}
