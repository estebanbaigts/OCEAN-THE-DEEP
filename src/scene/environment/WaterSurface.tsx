import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, ShaderMaterial } from 'three'
import { QUALITY } from '../../core/quality'
import { useExperience } from '../../core/store'
import { noiseGlsl, oceanGlsl } from '../../shaders/ocean'
import { sharedUniforms } from '../../shaders/uniforms'
import { skyGlsl, wavesGlsl } from '../../shaders/waves'

const RADIUS = 580
const RING_EXPONENT = 2.1

const vertexShader = /* glsl */ `
uniform float uTime;
uniform float uSegments;
uniform float uRings;
varying vec3 vWorld;
varying vec3 vNormalW;
varying float vCrest;
${wavesGlsl}
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vec3 offset;
  vec3 n;
  float r = length(position.xz);
  float radial = ${(RADIUS * RING_EXPONENT).toFixed(1)} * pow(max(r / ${RADIUS.toFixed(1)}, 0.0001), ${(1 - 1 / RING_EXPONENT).toFixed(4)}) / uRings;
  float spacing = max(radial, r * 6.2831853 / uSegments);
  oceanWaves(w.xz, uTime, spacing, offset, n);
  float fade = 1.0 - smoothstep(180.0, 520.0, r);
  w.xyz += offset * fade;
  vWorld = w.xyz;
  vNormalW = normalize(mix(vec3(0.0, 1.0, 0.0), n, fade));
  vCrest = offset.y * fade;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`

const fragmentShader = /* glsl */ `
${noiseGlsl}
${oceanGlsl}
${skyGlsl}
varying vec3 vWorld;
varying vec3 vNormalW;
varying float vCrest;

float ripple(vec2 p) {
  return noise3(vec3(p * 0.55 + vec2(uTime * 0.32, uTime * 0.17), uTime * 0.21)) * 0.65
       + noise3(vec3(p * 1.7 - vec2(uTime * 0.51, -uTime * 0.38), uTime * 0.4)) * 0.28
       + noise3(vec3(p * 4.6 + vec2(-uTime * 0.7, uTime * 0.6), uTime * 0.8)) * 0.07;
}

void main() {
  vec3 ray = vWorld - cameraPosition;
  float dist = length(ray);
  vec3 v = ray / dist;
  const float e = 0.12;
  float detail = 1.0 - smoothstep(40.0, 320.0, dist);
  float h = ripple(vWorld.xz);
  vec2 slope = vec2(ripple(vWorld.xz + vec2(e, 0.0)) - h, ripple(vWorld.xz + vec2(0.0, e)) - h) / e;
  vec3 n = normalize(vNormalW + vec3(-slope.x, 0.0, -slope.y) * 0.62 * (0.2 + 0.8 * detail));

  vec3 color;
  if (cameraPosition.y > 0.0) {
    float cosine = max(dot(-v, n), 0.0);
    float fresnel = 0.02 + 0.98 * pow(1.0 - cosine, 5.0);
    vec3 r = reflect(v, n);
    r.y = abs(r.y);
    vec3 body = vec3(0.0035, 0.034, 0.058) + vec3(0.012, 0.095, 0.095) * smoothstep(-0.2, 1.4, vCrest);
    color = mix(body, skyColor(r), fresnel);
    color += vec3(1.0, 0.78, 0.5) * pow(max(dot(r, uSunDir), 0.0), 380.0) * 5.0;
    color = mix(color, skyColor(normalize(vec3(v.x, 0.004, v.z))), smoothstep(150.0, 560.0, dist));
  } else {
    // Seen from below: Snell's window to the sky, total internal reflection around it.
    // A calmer normal keeps the window readable from depth instead of breaking into speckle.
    n = normalize(mix(vec3(0.0, 1.0, 0.0), n, 0.62));
    vec3 down = -n;
    vec3 refracted = refract(v, down, 1.333);
    vec3 mirrored = reflect(v, down);
    vec3 inner = waterColor(vec3(mirrored.x, abs(mirrored.y) * 0.35, mirrored.z), 3.0) * 0.95;
    if (dot(refracted, refracted) > 0.0) {
      float grazing = 1.0 - max(dot(refracted, n), 0.0);
      float reflectance = 0.02 + 0.98 * pow(grazing, 5.0);
      vec3 above = skyColor(normalize(refracted)) * vec3(0.55, 0.86, 0.96);
      float window = smoothstep(0.0, 0.34, refracted.y);
      color = mix(inner, mix(above, inner, reflectance), window);
    } else {
      color = inner + vec3(0.03, 0.13, 0.15) * pow(h, 3.0);
    }
    color = applyWater(color, vWorld, cameraPosition);
  }
  gl_FragColor = vec4(color, 1.0);
}
`

/** Polar grid: dense under the camera, sparse towards the horizon. */
const ringCount = (segments: number) => Math.round(segments * 0.75)

function createSurfaceGeometry(segments: number) {
  const rings = ringCount(segments)
  const positions = new Float32Array((rings + 1) * (segments + 1) * 3)
  const index: number[] = []
  let k = 0
  for (let j = 0; j <= rings; j++) {
    const r = RADIUS * (j / rings) ** RING_EXPONENT
    for (let i = 0; i <= segments; i++, k++) {
      const a = (i / segments) * Math.PI * 2
      positions.set([Math.cos(a) * r, 0, Math.sin(a) * r], k * 3)
    }
  }
  for (let j = 0; j < rings; j++) {
    for (let i = 0; i < segments; i++) {
      const a = j * (segments + 1) + i
      const c = a + segments + 1
      index.push(a, a + 1, c, a + 1, c + 1, c)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(positions, 3))
  geometry.setIndex(index)
  return geometry
}

export function WaterSurface() {
  const mesh = useRef<Mesh>(null)
  const quality = useExperience((s) => s.quality)
  const geometry = useMemo(() => createSurfaceGeometry(QUALITY[quality].surfaceSegments), [quality])
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: { ...sharedUniforms, uSegments: { value: 1 }, uRings: { value: 1 } },
        side: DoubleSide,
      }),
    [],
  )
  useEffect(() => {
    const segments = QUALITY[quality].surfaceSegments
    material.uniforms.uSegments.value = segments
    material.uniforms.uRings.value = ringCount(segments)
  }, [material, quality])
  useEffect(() => () => geometry.dispose(), [geometry])
  useEffect(() => () => material.dispose(), [material])
  useFrame(({ camera }) => mesh.current?.position.set(camera.position.x, 0, camera.position.z))
  return <mesh ref={mesh} geometry={geometry} material={material} frustumCulled={false} />
}
