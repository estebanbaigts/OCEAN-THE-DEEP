import { fieldGlsl } from '../../shaders/ocean'

/** Reconstructs the world-space ray of a screen pixel. */
const rayGlsl = /* glsl */ `
uniform mat4 uProjectionInverse;
uniform mat4 uCameraWorld;

vec3 worldAt(vec2 uv, float depth) {
  vec4 view = uProjectionInverse * vec4(uv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
  return (uCameraWorld * vec4(view.xyz / view.w, 1.0)).xyz;
}
`

export const shaftFragment = /* glsl */ `
${fieldGlsl}
${rayGlsl}
uniform sampler2D uDepth;
uniform sampler2D uCaustics;
uniform vec3 uSunDir;
uniform float uTime;
uniform float uSunshine;
varying vec2 vUv;

void main() {
  vec3 target = worldAt(vUv, texture2D(uDepth, vUv).r);
  vec3 ray = target - cameraPosition;
  float far = length(ray);
  ray /= far;
  if (!lensBelow(ray)) {
    gl_FragColor = vec4(0.0);
    return;
  }
  float reach = min(far, 70.0);
  if (ray.y > 0.0) reach = min(reach, max(-cameraPosition.y, 0.0) / ray.y + 0.5);
  float stepSize = reach / float(SHAFT_STEPS);
  // Moving the dither every frame turns a visible lattice into fine film grain.
  vec2 cell = gl_FragCoord.xy + 5.588238 * floor(fract(uTime * 0.9375) * 64.0);
  float jitter = fract(52.9829189 * fract(dot(cell, vec2(0.06711056, 0.00583715))));
  float light = 0.0;
  for (int i = 0; i < SHAFT_STEPS; i++) {
    float d = (float(i) + jitter) * stepSize;
    vec3 p = cameraPosition + ray * d;
    // The same focused light that dapples the animals, seen hanging in the water.
    vec2 q = p.xz - uSunDir.xz / uSunDir.y * p.y;
    float beam = textureLod(uCaustics, q / 47.0, 3.2).r * textureLod(uCaustics, q / 131.0 + uTime * 0.006, 2.4).r;
    beam = max(beam * 4.0 - 0.72, 0.0);
    light += beam * beam * exp(min(p.y, 0.0) * 0.055) * exp(-d * 0.028) * smoothstep(0.5, 7.0, d);
  }
  light *= stepSize;
  float toSun = max(dot(ray, uSunDir), 0.0);
  float phase = 0.28 + 1.5 * toSun * toSun * toSun * toSun + 0.2 * max(ray.y, 0.0);
  gl_FragColor = vec4(vec3(0.30, 0.74, 0.82) * light * phase * 0.085 * uSunshine * uSunshine, 1.0);
}
`

export const brightFragment = /* glsl */ `
uniform sampler2D uSource;
uniform vec2 uTexel;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(uSource, vUv + uTexel * vec2(-0.5, -0.5)).rgb + texture2D(uSource, vUv + uTexel * vec2(0.5, -0.5)).rgb
         + texture2D(uSource, vUv + uTexel * vec2(-0.5, 0.5)).rgb + texture2D(uSource, vUv + uTexel * vec2(0.5, 0.5)).rgb;
  c *= 0.25;
  float luma = max(c.r, max(c.g, c.b));
  gl_FragColor = vec4(min(c * smoothstep(0.55, 1.1, luma), vec3(12.0)), 1.0);
}
`

export const blurFragment = /* glsl */ `
uniform sampler2D uSource;
uniform vec2 uTexel;
uniform float uGain;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(uSource, vUv).rgb * 4.0;
  c += texture2D(uSource, vUv + uTexel * vec2(-1.0, -1.0)).rgb + texture2D(uSource, vUv + uTexel * vec2(1.0, -1.0)).rgb;
  c += texture2D(uSource, vUv + uTexel * vec2(-1.0, 1.0)).rgb + texture2D(uSource, vUv + uTexel * vec2(1.0, 1.0)).rgb;
  gl_FragColor = vec4(c / 8.0 * uGain, 1.0);
}
`

export const compositeFragment = /* glsl */ `
${fieldGlsl}
${rayGlsl}
uniform sampler2D uScene;
uniform sampler2D uShafts;
uniform sampler2D uBloom;
uniform vec2 uShaftTexel;
uniform float uTime;
uniform float uWet;
uniform float uAspect;
varying vec2 vUv;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

// Water left running down the glass just after the lens breaks the surface.
vec2 droplets(vec2 uv, out float rim) {
  vec2 offset = vec2(0.0);
  rim = 0.0;
  for (int layer = 0; layer < 2; layer++) {
    float scale = layer == 0 ? 7.0 : 15.0;
    vec2 p = uv * vec2(uAspect, 1.0) * scale;
    p.y += uTime * (0.25 + float(layer) * 0.2) + (1.0 - uWet) * 1.4;
    vec2 cell = floor(p);
    float r = hash(cell + float(layer) * 17.0);
    vec2 centre = vec2(0.25 + 0.5 * hash(cell + 3.1), 0.25 + 0.5 * hash(cell + 8.7));
    vec2 d = (fract(p) - centre) * vec2(1.0, 0.72);
    float radius = (0.08 + 0.2 * r) * step(0.55, r) * smoothstep(0.0, 0.6, uWet);
    float inside = 1.0 - smoothstep(radius * 0.7, radius + 0.001, length(d));
    offset -= d * inside * 0.16 / scale * 3.0;
    rim += inside * smoothstep(radius * 0.35, radius, length(d)) * 0.5;
  }
  return offset;
}

// Fitted ACES curve, matching the renderer's filmic tone mapping.
vec3 aces(vec3 color) {
  const mat3 input_ = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
  const mat3 output_ = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
  color = input_ * (color / 0.6);
  vec3 a = color * (color + 0.0245786) - 0.000090537;
  vec3 b = color * (0.983729 * color + 0.4329510) + 0.238081;
  return clamp(output_ * (a / b), 0.0, 1.0);
}

void main() {
  vec2 uv = vUv;
  float line = 0.0;
  float rim = 0.0;
  float under = cameraPosition.y < 0.0 ? 1.0 : 0.0;

  if (abs(cameraPosition.y) < 6.0) {
    // The waterline: where the front glass cuts through the sea.
    vec3 glass = cameraPosition + normalize(worldAt(vUv, 1.0) - cameraPosition) * LENS;
    float d = glass.y - oceanHeight(glass.xz);
    float pixel = max(fwidth(d), 1e-6);
    float band = d / (pixel * 9.0);
    line = exp(-band * band);
    under = smoothstep(pixel, -pixel, d);
    // The meniscus bends the picture on both sides of the line.
    uv.y += band * exp(-band * band * 0.45) * 0.03;
  }
  // Slow refraction of the water itself.
  uv += under * vec2(sin(uv.y * 21.0 + uTime * 1.3), cos(uv.x * 17.0 + uTime * 1.1)) * 0.0011;
  if (uWet > 0.01) uv += droplets(vUv, rim) * (1.0 - under);

  vec3 color = texture2D(uScene, uv).rgb;
  // Four taps dissolve the dither pattern of the ray march.
  vec2 o = uShaftTexel * 1.25;
  color += 0.25 * (texture2D(uShafts, uv + vec2(o.x, o.y * 0.4)).rgb + texture2D(uShafts, uv - vec2(o.x, o.y * 0.4)).rgb
         + texture2D(uShafts, uv + vec2(-o.x * 0.4, o.y)).rgb + texture2D(uShafts, uv - vec2(-o.x * 0.4, o.y)).rgb);
  color += texture2D(uBloom, uv).rgb * 0.6;
  color += rim * vec3(0.25, 0.3, 0.33) * (1.0 - under);
  if (line > 0.004) {
    vec3 below = texture2D(uScene, uv - vec2(0.0, 0.03)).rgb;
    vec3 meniscus = below * 0.45 + vec3(0.004, 0.028, 0.036);
    color = mix(color, meniscus, line * 0.85);
    color += vec3(0.30, 0.52, 0.55) * pow(line, 7.0) * (0.6 + 0.4 * sin(vUv.x * 40.0 + uTime * 2.0));
  }

  color = aces(color);
  vec2 centred = vUv - 0.5;
  color *= 1.0 - 0.62 * smoothstep(0.22, 0.86, length(centred * vec2(1.0, 0.9)));
  color = mix(color * 12.92, 1.055 * pow(color, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, color));
  // In the black of the deep, full grain would crawl on an OLED screen: keep only enough to dither.
  color += (hash(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) * mix(0.022, 0.008, smoothstep(150.0, 400.0, -cameraPosition.y));
  gl_FragColor = vec4(color, 1.0);
}
`
