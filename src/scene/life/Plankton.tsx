import { useEffect, useMemo } from 'react'
import { AdditiveBlending, BufferAttribute, BufferGeometry, ShaderMaterial } from 'three'
import { QUALITY } from '../../core/quality'
import { seeded } from '../../core/random'
import { useExperience } from '../../core/store'
import { sharedUniforms } from '../../shaders/uniforms'

const BOX = 32

const vertexShader = /* glsl */ `
uniform float uTime;
uniform float uPointHeight;
attribute vec4 aSeed;
varying vec3 vColor;

void main() {
  vec3 p = position + vec3(0.09, 0.02, 0.05) * uTime;
  p.x += sin(uTime * 0.21 + aSeed.x * 6.28) * 0.4;
  p.y += sin(uTime * 0.17 + aSeed.y * 6.28) * 0.3;
  p = mod(p - cameraPosition + ${(BOX / 2).toFixed(1)}, ${BOX.toFixed(1)}) + cameraPosition - ${(BOX / 2).toFixed(1)};
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;

  // Each cell waits its turn, then flashes: a quick rise and a slower death.
  float period = 3.5 + aSeed.z * 11.0;
  float t = fract(uTime / period + aSeed.w) * period;
  float flash = smoothstep(0.0, 0.12, t) * exp(-t * 1.7);
  float size = 0.035 + 0.07 * pow(aSeed.x, 4.0) + 0.16 * flash * aSeed.y;
  float pixels = size * uPointHeight / max(-mv.z, 0.1);
  gl_PointSize = clamp(pixels * 2.0, 2.0, 34.0);
  float fade = smoothstep(0.8, 3.0, -mv.z) * exp(-max(-mv.z, 0.0) * 0.07) * min(pixels, 1.0);
  vec3 tint = mix(vec3(0.04, 0.42, 1.0), vec3(0.12, 1.0, 0.72), step(0.72, aSeed.y));
  vColor = tint * (0.11 * step(0.65, aSeed.z) + flash * 5.0) * fade;
}
`

const fragmentShader = /* glsl */ `
varying vec3 vColor;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float glow = exp(-r * r * 14.0) + 0.2 * exp(-r * r * 3.5) * (1.0 - r * r);
  gl_FragColor = vec4(vColor * max(glow, 0.0), 1.0);
}
`

/** Bioluminescent plankton: points that flash on their own in the dark around the lens. */
export function Plankton() {
  const count = Math.round(QUALITY[useExperience((s) => s.quality)].particles * 0.45)
  const geometry = useMemo(() => {
    const random = seeded(71)
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(Float32Array.from({ length: count * 3 }, () => random() * BOX), 3))
    g.setAttribute('aSeed', new BufferAttribute(Float32Array.from({ length: count * 4 }, random), 4))
    return g
  }, [count])
  const material = useMemo(
    () => new ShaderMaterial({ vertexShader, fragmentShader, uniforms: { ...sharedUniforms }, transparent: true, depthWrite: false, blending: AdditiveBlending }),
    [],
  )
  useEffect(() => () => geometry.dispose(), [geometry])
  useEffect(() => () => material.dispose(), [material])
  return <points geometry={geometry} material={material} frustumCulled={false} />
}
