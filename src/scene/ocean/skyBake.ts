import { HalfFloatType, LinearFilter, RepeatWrapping, ShaderMaterial, WebGLRenderTarget, type WebGLRenderer } from 'three'
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js'
import { noiseGlsl } from '../../shaders/ocean'
import { sharedUniforms } from '../../shaders/uniforms'
import { passVertex } from '../render/passVertex'

const fragment = /* glsl */ `
${noiseGlsl}
uniform vec3 uSunDir;
uniform float uOvercast;
varying vec2 vUv;

void main() {
  float azimuth = (vUv.x - 0.5) * 6.2831853;
  float h = vUv.y * vUv.y;
  float r = sqrt(1.0 - h * h);
  vec3 dir = vec3(cos(azimuth) * r, h, sin(azimuth) * r);
  float sun = max(dot(dir, uSunDir), 0.0);

  // Deep zenith, pale humid horizon, a warm halo around a low sun.
  vec3 color = mix(vec3(0.40, 0.52, 0.64), vec3(0.036, 0.125, 0.315), pow(h, 0.46));
  color += vec3(1.0, 0.62, 0.32) * pow(sun, 8.0) * 0.36 + vec3(1.0, 0.82, 0.55) * pow(sun, 200.0) * 1.5;

  // Two layers of cloud: broad cumulus banks and high streaks.
  vec2 plane = dir.xz / (h + 0.09);
  float warp = fbm3(vec3(plane * 0.9, 3.0));
  float bank = fbm3(vec3(plane * 0.55 + warp * 1.3, 0.0)) + 0.32 * fbm3(vec3(plane * 2.6, 5.0));
  float cloud = smoothstep(0.66, 0.98, bank) * smoothstep(0.015, 0.14, h);
  float lit = clamp((bank - fbm3(vec3((plane + uSunDir.xz * 0.12) * 0.55 + warp * 1.3, 0.0)) - 0.32 * fbm3(vec3(plane * 2.6, 5.0))) * 4.0 + 0.55, 0.0, 1.0);
  vec3 cloudColor = mix(vec3(0.34, 0.40, 0.49), vec3(0.98, 0.91, 0.82), lit) + vec3(0.5, 0.35, 0.2) * pow(sun, 6.0);
  color = mix(color, cloudColor, cloud * 0.9);
  float streak = smoothstep(0.55, 0.9, fbm3(vec3(plane.x * 1.2, plane.y * 4.5, 9.0)));
  color = mix(color, vec3(0.8, 0.8, 0.82), streak * 0.28 * smoothstep(0.1, 0.45, h));
  if (uOvercast > 0.5) {
    // A closed, low ceiling: brighter overhead, heavy bases, no sun.
    float deck = fbm3(vec3(plane * 0.75 + warp * 1.6, 11.0));
    float torn = fbm3(vec3(plane * 2.1 - warp, 17.0));
    color = mix(vec3(0.27, 0.31, 0.35), vec3(0.44, 0.48, 0.53), pow(h, 0.6));
    color *= 0.62 + 0.9 * deck * (0.55 + 0.9 * torn);
    color = mix(vec3(0.30, 0.34, 0.38), color, smoothstep(0.0, 0.16, h));
  }
  gl_FragColor = vec4(color, 1.0);
}
`

/** The sky never changes, so it is painted once and sampled everywhere. */
export function bakeSky(renderer: WebGLRenderer, overcast: boolean) {
  const target = new WebGLRenderTarget(1024, 512, { type: HalfFloatType, depthBuffer: false })
  target.texture.wrapS = RepeatWrapping
  target.texture.minFilter = target.texture.magFilter = LinearFilter
  const material = new ShaderMaterial({ vertexShader: passVertex, fragmentShader: fragment, uniforms: { uSunDir: sharedUniforms.uSunDir, uOvercast: { value: overcast ? 1 : 0 } } })
  const quad = new FullScreenQuad(material)
  const previous = renderer.getRenderTarget()
  renderer.setRenderTarget(target)
  quad.render(renderer)
  renderer.setRenderTarget(previous)
  material.dispose()
  quad.dispose()
  return target
}
