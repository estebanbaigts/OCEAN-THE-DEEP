import { useEffect, useMemo } from 'react'
import { AdditiveBlending, BufferAttribute, BufferGeometry, ShaderMaterial } from 'three'
import { QUALITY } from '../../core/quality'
import { useExperience } from '../../core/store'
import { seeded } from '../../core/random'
import { lampGlsl } from '../../shaders/lamp'
import { waterGlsl } from '../../shaders/ocean'
import { sharedUniforms } from '../../shaders/uniforms'

const BOX = 46

const vertexShader = /* glsl */ `
${waterGlsl}
${lampGlsl}
uniform float uLamp;
uniform vec4 uWhales[5];
uniform float uPointHeight;
uniform float uGlow;
attribute vec3 aSeed;
varying float vAlpha;
varying vec3 vColor;

void main() {
  // Particles live in world space and wrap around a box that travels with the camera.
  vec3 current = vec3(0.16, -0.045, 0.07) * uTime;
  vec3 p = position + current;
  p.x += sin(uTime * 0.23 + aSeed.x * 6.28 + p.z * 0.11) * 0.55;
  p.y += sin(uTime * 0.19 + aSeed.y * 6.28 + p.x * 0.13) * 0.4;
  p.z += cos(uTime * 0.17 + aSeed.z * 6.28 + p.y * 0.12) * 0.55;
  p = mod(p - cameraPosition + ${(BOX / 2).toFixed(1)}, ${BOX.toFixed(1)}) + cameraPosition - ${(BOX / 2).toFixed(1)};

  // Water displaced by the passing animal pushes nearby flakes aside.
  for (int i = 0; i < 5; i++) {
    vec3 away = p - uWhales[i].xyz;
    float d = length(away) / max(uWhales[i].w * 0.45, 0.5);
    p += normalize(away + 1e-4) * 2.2 * exp(-d * d);
  }

  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float size = 0.016 + 0.05 * pow(aSeed.x, 5.0);
  float pixels = size * uPointHeight / max(-mv.z, 0.1);
  gl_PointSize = clamp(pixels, 1.0, 22.0);

  float depth = max(-p.y, 0.0);
  float shimmer = 0.45 + causticsAt(p) * 1.6;
  vColor = vec3(0.28, 0.55, 0.62) * max(exp(-depth * 0.014), uGlow) * shimmer + vec3(0.5, 0.66, 0.74) * uLamp * lampAt(mv.xyz) * 1.3;
  float near = smoothstep(0.35, 2.6, -mv.z);
  float far = 1.0 - smoothstep(${(BOX * 0.28).toFixed(1)}, ${(BOX * 0.5).toFixed(1)}, -mv.z);
  float defocus = min(1.0, 7.0 / max(gl_PointSize, 1.0));
  vAlpha = near * far * step(p.y, -0.2) * step(cameraPosition.y, 0.0) * min(pixels, 1.0) * (0.35 + 0.65 * defocus);
}
`

const fragmentShader = /* glsl */ `
varying float vAlpha;
varying vec3 vColor;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float soft = 1.0 - smoothstep(0.25, 1.0, r);
  gl_FragColor = vec4(vColor * soft * vAlpha, 1.0);
}
`

/** Suspended organic matter: the main cue for depth, scale and current. `glow` keeps it visible where no sunlight reaches, `lamp` lets the camera lamp catch it. */
export function MarineSnow({ glow = 0, lamp = false }: { glow?: number; lamp?: boolean }) {
  const count = QUALITY[useExperience((s) => s.quality)].particles
  const geometry = useMemo(() => {
    const random = seeded(11)
    const positions = new Float32Array(count * 3)
    const seeds = new Float32Array(count * 3)
    for (let i = 0; i < count * 3; i++) {
      positions[i] = random() * BOX
      seeds[i] = random()
    }
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(positions, 3))
    g.setAttribute('aSeed', new BufferAttribute(seeds, 3))
    return g
  }, [count])
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: { ...sharedUniforms, uGlow: { value: glow }, uLamp: { value: lamp ? 1 : 0 } },
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    [glow, lamp],
  )
  useEffect(() => () => geometry.dispose(), [geometry])
  useEffect(() => () => material.dispose(), [material])
  return <points geometry={geometry} material={material} frustumCulled={false} />
}
