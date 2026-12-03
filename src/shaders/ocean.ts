/**
 * Shared description of the sea: the shape of its surface and the water as an
 * optical medium. The backdrop, the surface, the animals and the particles all
 * include these chunks, so distance haze always matches the colour behind it.
 */
export const noiseGlsl = /* glsl */ `
float hash13(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}

float noise3(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash13(i + vec3(0, 0, 0)), hash13(i + vec3(1, 0, 0)), f.x),
        mix(hash13(i + vec3(0, 1, 0)), hash13(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash13(i + vec3(0, 0, 1)), hash13(i + vec3(1, 0, 1)), f.x),
        mix(hash13(i + vec3(0, 1, 1)), hash13(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}

float fbm3(vec3 p) {
  float sum = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 4; i++) {
    sum += amp * noise3(p);
    p = p * 2.03 + vec3(1.7, 9.2, 4.1);
    amp *= 0.5;
  }
  return sum;
}
`

/** Height of the simulated surface and the medium the lens sits in. */
export const fieldGlsl = /* glsl */ `
uniform sampler2D uOceanDisp0;
uniform sampler2D uOceanDisp1;
uniform vec3 uPatch;

/** Distance of the virtual front glass: what makes a half submerged view possible. */
const float LENS = 0.55;

vec3 oceanDisplacement(vec2 xz) {
  return textureLod(uOceanDisp0, xz / uPatch.x, 0.0).xyz + textureLod(uOceanDisp1, xz / uPatch.y, 0.0).xyz;
}

float oceanHeight(vec2 xz) {
  // One correction step for the horizontal movement of the water.
  vec2 origin = xz - oceanDisplacement(xz).xz;
  return oceanDisplacement(origin).y;
}

/** Whether the piece of glass this ray leaves through is under water. */
bool lensBelow(vec3 dir) {
  if (abs(cameraPosition.y) > 6.0) return cameraPosition.y < 0.0;
  vec3 p = cameraPosition + dir * LENS;
  return p.y < oceanHeight(p.xz);
}
`

export const waterGlsl = /* glsl */ `
uniform vec3 uSunDir;
uniform float uTime;
uniform sampler2D uCaustics;
uniform float uSunshine;

const vec3 SUN_TINT = vec3(1.0, 0.93, 0.8);

// Sunlight left after travelling down to a given depth: red dies first.
vec3 sunAtDepth(float depth) {
  vec3 tint = mix(vec3(0.19, 0.22, 0.25), SUN_TINT, uSunshine);
  return tint * exp(-max(depth, 0.0) * vec3(0.055, 0.018, 0.013));
}

// Colour of open water seen along a direction.
vec3 waterColor(vec3 dir, float camDepth) {
  vec3 abyss = vec3(0.0003, 0.0036, 0.0112);
  vec3 blue = vec3(0.0034, 0.052, 0.122);
  vec3 bright = vec3(0.040, 0.285, 0.430);
  float up = smoothstep(-0.05, 1.0, dir.y);
  vec3 color = mix(blue, bright, pow(up, 1.7));
  color = mix(color, abyss, smoothstep(0.02, 0.85, -dir.y));
  float sun = max(dot(dir, uSunDir), 0.0);
  float s2 = sun * sun;
  float s4 = s2 * s2;
  color += (vec3(0.10, 0.30, 0.34) * s4 * s2 * sun + vec3(0.16, 0.24, 0.22) * pow(sun, 40.0)) * uSunshine;
  // Under cloud the sea loses its brilliance and turns slate.
  float luma = dot(color, vec3(0.25, 0.6, 0.15));
  color = mix(mix(color, vec3(luma * 0.8, luma, luma * 1.12), 0.45) * 0.58, color, uSunshine);
  return color * exp(-max(camDepth, 0.0) * vec3(0.030, 0.016, 0.012)) * 1.5;
}

// Network of sunlight focused by the waves, simulated once per frame into a tile.
float causticsAt(vec3 worldPos) {
  float depth = max(-worldPos.y, 0.0);
  vec2 onSurface = worldPos.xz - uSunDir.xz / uSunDir.y * worldPos.y;
  float light = textureLod(uCaustics, onSurface / 47.0, min(depth * 0.11, 4.0)).r;
  return max(light - 0.62, 0.0) * 1.15 * exp(-depth * 0.04) * uSunshine;
}
`

export const mediumGlsl = /* glsl */ `
${fieldGlsl}
${waterGlsl}

// Absorption and in-scattering between the lens and a point.
vec3 applyWater(vec3 color, vec3 worldPos, vec3 camPos) {
  vec3 ray = worldPos - camPos;
  float dist = length(ray);
  vec3 dir = ray / max(dist, 1e-4);
  if (!lensBelow(dir)) return color;
  vec3 transmit = exp(-dist * vec3(0.030, 0.0105, 0.0078));
  float haze = 1.0 - exp(-max(dist - 4.0, 0.0) * 0.0135);
  return mix(color * transmit, waterColor(dir, -camPos.y), haze);
}

/** Strength of the sun's glint on wet skin in open air; a surface may set it before calling seaLight. */
float wetGlint = 2.6;

// Illumination received by a surface, under water or breaking through it.
vec3 seaLight(vec3 albedo, vec3 n, vec3 v, vec3 worldPos, float gloss, float occlusion) {
  float depth = -worldPos.y;
  float air = depth < 2.5 ? smoothstep(-0.12, 0.12, worldPos.y - oceanHeight(worldPos.xz)) : 0.0;
  float facing = max(dot(n, uSunDir), 0.0);
  float up = n.y * 0.5 + 0.5;
  vec3 h = normalize(uSunDir + v);
  float highlight = max(dot(n, h), 0.0);
  float fresnel = 1.0 - max(dot(n, v), 0.0);
  float rim = fresnel * fresnel * fresnel;

  depth = max(depth, 0.0);
  vec3 sun = sunAtDepth(depth);
  float caustic = causticsAt(worldPos);
  vec3 skyFill = vec3(0.095, 0.340, 0.480) * exp(-depth * 0.016);
  vec3 deepFill = vec3(0.019, 0.092, 0.142) * exp(-depth * 0.012);
  vec3 ambient = mix(deepFill, skyFill, up * up) * 2.5;
  vec3 direct = sun * facing * (1.45 + 2.8 * caustic * smoothstep(0.0, 0.7, n.y));
  vec3 spec = sun * pow(highlight, 48.0) * gloss * (0.6 + caustic);
  vec3 submerged = albedo * (ambient + direct) + spec + waterColor(reflect(-v, n), depth) * rim * 0.85;

  if (air > 0.0) {
    // Wet skin in open air is dark, with the sky sliding off it.
    vec3 wet = albedo * 0.5 * (mix(vec3(0.04, 0.07, 0.09), vec3(0.28, 0.38, 0.55), up) + SUN_TINT * facing * 1.25);
    wet += SUN_TINT * pow(highlight, 150.0) * wetGlint + vec3(0.30, 0.42, 0.55) * rim * 0.38;
    submerged = mix(submerged, wet, air);
  }
  return submerged * occlusion;
}
`

export const skyGlsl = /* glsl */ `
uniform sampler2D uSkyMap;
uniform sampler2D uOvercastMap;

vec2 skyUv(vec3 dir) {
  // Extra resolution is spent near the horizon, where clouds are thinnest.
  return vec2(atan(dir.z, dir.x) / 6.2831853 + 0.5, sqrt(clamp(dir.y, 0.0, 1.0)));
}

vec3 skyColor(vec3 dir) {
  float sun = max(dot(dir, uSunDir), 0.0);
  vec3 color = mix(textureLod(uOvercastMap, skyUv(dir), 0.0).rgb, textureLod(uSkyMap, skyUv(dir), 0.0).rgb, uSunshine);
  return color + vec3(1.0, 0.92, 0.75) * smoothstep(0.99935, 0.99965, sun) * 14.0 * uSunshine * uSunshine;
}
`
