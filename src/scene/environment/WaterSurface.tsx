import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, ShaderMaterial } from 'three'
import { QUALITY } from '../../core/quality'
import { DEEP_Y } from '../../core/world'
import { useExperience } from '../../core/store'
import { mediumGlsl, noiseGlsl, skyGlsl } from '../../shaders/ocean'
import { disturbanceGlsl } from '../../shaders/disturbance'
import { sharedUniforms } from '../../shaders/uniforms'
import { SURFACE_LAYER } from '../render/layers'

const RADIUS = 900
const RING_EXPONENT = 2.4

const vertexShader = /* glsl */ `
${disturbanceGlsl}
uniform float uTime;
uniform sampler2D uOceanDisp0;
uniform sampler2D uOceanDisp1;
uniform sampler2D uOceanDisp2;
uniform vec3 uPatch;
uniform float uSegments;
uniform float uRings;
uniform float uTexels;
varying vec3 vWorld;
varying vec2 vOrigin;

vec3 band(sampler2D map, vec2 xz, float patchSize, float spacing) {
  // Waves finer than the mesh are read from a coarser mip instead of aliasing.
  float lod = log2(max(spacing * uTexels / patchSize, 1.0));
  return textureLod(map, xz / patchSize, lod).xyz;
}

void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  float r = length(position.xz);
  float radial = ${(RADIUS * RING_EXPONENT).toFixed(1)} * pow(max(r / ${RADIUS.toFixed(1)}, 0.0001), ${(1 - 1 / RING_EXPONENT).toFixed(4)}) / uRings;
  float spacing = max(radial, r * 6.2831853 / uSegments);
  vec3 d = band(uOceanDisp0, w.xz, uPatch.x, spacing) + band(uOceanDisp1, w.xz, uPatch.y, spacing)
         + band(uOceanDisp2, w.xz, uPatch.z, spacing);
  vOrigin = w.xz;
  w.xyz += d * (1.0 - smoothstep(500.0, 880.0, r));
  if (r < 130.0) w.y += disturbanceHeight(vOrigin, uTime);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`

const fragmentShader = /* glsl */ `
${noiseGlsl}
${mediumGlsl}
${skyGlsl}
${disturbanceGlsl}
uniform sampler2D uOceanDisp2;
uniform sampler2D uOceanDeriv0;
uniform sampler2D uOceanDeriv1;
uniform sampler2D uOceanDeriv2;
uniform sampler2D uRefraction;
uniform sampler2D uRefractionDepth;
uniform mat4 uInverseViewProjection;
uniform vec2 uResolution;
uniform float uSeeThrough;
varying vec3 vWorld;
varying vec2 vOrigin;

// What lies under the surface, bent by the waves and swallowed by the water.
vec3 seeThrough(vec3 body, vec3 n, vec3 v, float dist) {
  vec2 screen = gl_FragCoord.xy / uResolution;
  vec2 bent = clamp(screen + n.xz * 0.06 / (1.0 + dist * 0.045), vec2(0.001), vec2(0.999));
  float depth = texture2D(uRefractionDepth, bent).r;
  // Never smear something standing in front of this patch of water onto it.
  if (depth < gl_FragCoord.z) {
    bent = screen;
    depth = texture2D(uRefractionDepth, bent).r;
  }
  if (depth >= 0.99999 || depth < gl_FragCoord.z) return body;
  vec4 hit = uInverseViewProjection * vec4(bent * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
  vec3 below = hit.xyz / hit.w;
  float path = distance(below, vWorld);
  float sunk = max(vWorld.y - below.y, 0.0);
  // A high clear sun lights what is down there and the eye picks it out; a grey
  // sky leaves it dim behind a veil of reflected cloud.
  vec3 extinction = mix(vec3(0.62, 0.30, 0.25), vec3(0.34, 0.10, 0.085), uSunshine);
  vec3 transmit = exp(-extinction * (path * 0.75 + sunk * 0.45));
  vec3 seen = texture2D(uRefraction, bent).rgb * mix(0.36, 0.66, uSunshine) * vec3(0.9, 0.98, 1.0);
  return body * (1.0 - transmit) + seen * transmit;
}

void main() {
  vec3 toEye = cameraPosition - vWorld;
  float dist = length(toEye);
  vec3 v = toEye / dist;
  // Half submerged views: just in front of the glass, only the side of the surface
  // that matches the medium behind that part of the glass can exist.
  if (dist < 25.0 && abs(cameraPosition.y) < 6.0 && gl_FrontFacing == lensBelow(-v)) discard;

  vec4 d = texture2D(uOceanDeriv0, vOrigin / uPatch.x)
         + texture2D(uOceanDeriv1, vOrigin / uPatch.y)
         + texture2D(uOceanDeriv2, vOrigin / uPatch.z);
  // Capillary ripples that the simulation is too coarse for.
  vec2 ripple = texture2D(uOceanDeriv2, vOrigin.yx / 3.1 + uTime * 0.021).xy * 0.35;
  vec2 slope = d.xy / max(1.0 + d.zw, 0.35) + ripple * (1.0 - smoothstep(6.0, 45.0, dist));
  if (dist < 140.0) {
    const float e = 0.12;
    float here = disturbanceHeight(vOrigin, uTime);
    slope += vec2(disturbanceHeight(vOrigin + vec2(e, 0.0), uTime) - here, disturbanceHeight(vOrigin + vec2(0.0, e), uTime) - here) / e;
  }
  vec3 n = normalize(vec3(-slope.x, 1.0, -slope.y));
  // Unresolved waves roughen the surface with distance.
  float roughness = 0.07 + 0.3 * smoothstep(15.0, 600.0, dist);

  vec3 color;
  if (gl_FrontFacing) {
    float cosine = max(dot(n, v), 0.001);
    float fresnel = mix(0.02 + 0.98 * pow(1.0 - cosine, 5.0) / (1.0 + 2.2 * roughness), 1.0, (1.0 - uSunshine) * 0.12);
    vec3 r = reflect(-v, n);
    r.y = abs(r.y);
    vec3 reflection = skyColor(normalize(r));

    float crest = clamp(vWorld.y * 0.55 + 0.45, 0.0, 1.4);
    float through = pow(max(dot(-v, normalize(vec3(uSunDir.x, -0.25, uSunDir.z))), 0.0), 3.0);
    float steep = pow(0.5 - 0.5 * dot(uSunDir, n), 2.0);
    vec3 body = vec3(0.0016, 0.0150, 0.0280) + vec3(0.0010, 0.0120, 0.0160) * max(dot(n, uSunDir), 0.0);
    body += vec3(0.010, 0.160, 0.150) * crest * (through * (0.25 + 2.6 * steep) + 0.16 * cosine * cosine) * uSunshine;
    body *= mix(0.62, 1.0, uSunshine);
    if (uSeeThrough > 0.5) body = seeThrough(body, n, v, dist);
    color = mix(body, reflection, fresnel);

    vec3 h = normalize(v + uSunDir);
    float a2 = roughness * roughness * roughness * roughness + 0.00002;
    float nh = max(dot(n, h), 0.0);
    float denom = nh * nh * (a2 - 1.0) + 1.0;
    float glint = a2 / (3.14159 * denom * denom);
    color += vec3(1.0, 0.82, 0.58) * uSunshine * uSunshine * min(glint * (0.02 + 0.98 * pow(1.0 - max(dot(h, v), 0.0), 5.0)) / (4.0 * max(cosine, 0.12)), 28.0);

    float foam = texture2D(uOceanDisp0, vOrigin / uPatch.x).a + texture2D(uOceanDisp1, vOrigin / uPatch.y).a * 0.8;
    foam += texture2D(uOceanDisp2, vOrigin / uPatch.z).a * 0.25;
    float spray = dist < 140.0 ? impactFoam(vOrigin, uTime) : 0.0;
    foam += spray;
    if (foam > 0.02) {
      float lace = noise3(vec3(vOrigin * 2.3, uTime * 0.35)) * 0.65 + noise3(vec3(vOrigin * 7.1, uTime * 0.6)) * 0.35;
      float cover = smoothstep(0.05, 0.65, foam * (0.35 + 1.5 * lace * lace));
      vec3 white = vec3(0.30, 0.40, 0.48) + SUN_TINT * 0.55 * max(dot(n, uSunDir), 0.0);
      color = mix(color, white, cover * 0.9);
    }
    // White water where a surfacing animal breaks the sea.
    if (uWake.w > 0.01) {
      vec2 rel = (vOrigin - uWake.xy) / uWakeScale;
      vec2 axis = vec2(sin(uWake.z), cos(uWake.z));
      float along = dot(rel, axis);
      float across = dot(rel, vec2(axis.y, -axis.x));
      float hull = length(vec2((along + 1.5) / 14.0, across / 2.6));
      float trail = exp(-across * across / (4.0 + max(-along, 0.0) * 0.9)) * smoothstep(-46.0, -8.0, along) * (1.0 - smoothstep(-8.0, 4.0, along));
      float edge = (hull - 1.0) * 2.3;
      float churn = max(exp(-edge * edge) * 0.85, trail * 0.6) * uWake.w;
      float froth = noise3(vec3(vOrigin * 1.7, uTime * 0.9)) * 0.6 + noise3(vec3(vOrigin * 5.3, uTime * 1.7)) * 0.4;
      vec3 white = vec3(0.32, 0.43, 0.5) + SUN_TINT * 0.5 * max(dot(n, uSunDir), 0.0);
      color = mix(color, white, smoothstep(0.38, 0.95, churn * (0.25 + 1.45 * froth * froth + 0.25)) * 0.78);
    }
    // Aerial perspective melts the far sea into the sky.
    vec3 horizon = skyColor(normalize(vec3(-v.x, 0.012, -v.z)));
    color = mix(color, horizon, smoothstep(0.0, 1.0, 1.0 - exp(-max(dist - 60.0, 0.0) * 0.0032)));
  } else {
    // Seen from below: Snell's window onto the sky, total internal reflection around it.
    vec3 flat_n = normalize(mix(vec3(0.0, 1.0, 0.0), n, 1.0 - 0.45 * smoothstep(12.0, 90.0, dist)));
    vec3 incident = -v;
    vec3 refracted = refract(incident, -flat_n, 1.333);
    vec3 mirrored = reflect(incident, -flat_n);
    vec3 inner = waterColor(vec3(mirrored.x, -abs(mirrored.y) * 0.3 + 0.12, mirrored.z), 2.0) * 1.05;
    float open = dot(refracted, refracted);
    color = inner;
    if (open > 0.0) {
      float cosine = clamp(dot(refracted, flat_n), 0.0, 1.0);
      float reflectance = 0.02 + 0.98 * pow(1.0 - cosine, 5.0);
      vec3 above = skyColor(normalize(vec3(refracted.x, abs(refracted.y), refracted.z))) * vec3(0.62, 0.92, 1.0);
      above += SUN_TINT * pow(max(dot(refracted, uSunDir), 0.0), 350.0) * 9.0 * uSunshine;
      color = mix(inner, above, (1.0 - reflectance) * smoothstep(-0.05, 0.55, cosine));
    }
    color += vec3(0.02, 0.09, 0.1) * smoothstep(0.02, 0.6, length(slope)) * 0.5;
    color = applyWater(color, vWorld, cameraPosition);
  }
  gl_FragColor = vec4(color, 1.0);
}
`

const ringCount = (segments: number) => Math.round(segments * 0.8)

/** Polar grid: dense under the camera, sparse towards the horizon. */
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
        uniforms: { ...sharedUniforms, uSegments: { value: 1 }, uRings: { value: 1 }, uTexels: { value: 256 } },
        side: DoubleSide,
      }),
    [],
  )
  useEffect(() => {
    const settings = QUALITY[quality]
    material.uniforms.uSegments.value = settings.surfaceSegments
    material.uniforms.uRings.value = ringCount(settings.surfaceSegments)
    material.uniforms.uTexels.value = settings.oceanResolution
  }, [material, quality])
  useEffect(() => () => geometry.dispose(), [geometry])
  useEffect(() => () => material.dispose(), [material])
  useFrame(({ camera }) => {
    if (!mesh.current) return
    mesh.current.visible = camera.position.y > DEEP_Y
    mesh.current.position.set(camera.position.x, 0, camera.position.z)
  })
  // Drawn after opaque animals so that hidden water is never shaded.
  return <mesh ref={mesh} geometry={geometry} material={material} frustumCulled={false} renderOrder={5} layers={SURFACE_LAYER} />
}
