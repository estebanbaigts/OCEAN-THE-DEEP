/**
 * Shared description of the water as an optical medium. The backdrop, the
 * surface, the animals and the particles all include this chunk, so that
 * distance haze always matches the colour behind it.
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

export const oceanGlsl = /* glsl */ `
uniform vec3 uSunDir;
uniform float uTime;

const vec3 SUN_TINT = vec3(1.0, 0.93, 0.8);

// Sunlight left after travelling down to a given depth: red dies first.
vec3 sunAtDepth(float depth) {
  return SUN_TINT * exp(-max(depth, 0.0) * vec3(0.055, 0.018, 0.013));
}

// Colour of open water seen along a direction.
vec3 waterColor(vec3 dir, float camDepth) {
  vec3 abyss = vec3(0.0004, 0.0042, 0.0125);
  vec3 blue = vec3(0.0042, 0.060, 0.135);
  vec3 bright = vec3(0.045, 0.300, 0.440);
  float up = smoothstep(-0.05, 1.0, dir.y);
  vec3 color = mix(blue, bright, pow(up, 1.7));
  color = mix(color, abyss, smoothstep(0.02, 0.85, -dir.y));
  float sun = max(dot(dir, uSunDir), 0.0);
  color += vec3(0.10, 0.30, 0.34) * pow(sun, 7.0) + vec3(0.16, 0.24, 0.22) * pow(sun, 40.0);
  return color * exp(-max(camDepth, 0.0) * vec3(0.030, 0.017, 0.013)) * 1.28;
}

// Absorption and in-scattering between the camera and a point.
vec3 applyWater(vec3 color, vec3 worldPos, vec3 camPos) {
  if (camPos.y > 0.0) return color;
  vec3 ray = worldPos - camPos;
  float dist = length(ray);
  vec3 transmit = exp(-dist * vec3(0.030, 0.0105, 0.0078));
  float haze = 1.0 - exp(-max(dist - 4.0, 0.0) * 0.0135);
  vec3 attenuated = color * transmit;
  return mix(attenuated, waterColor(ray / max(dist, 1e-4), -camPos.y), haze);
}

// Moving network of focused light projected down from the waves.
float causticPattern(vec2 p, float t) {
  vec2 q = p;
  float c = 0.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    q += vec2(sin(q.y * 1.13 + t * 0.71 + fi * 2.1), cos(q.x * 0.97 - t * 0.57 + fi * 1.3)) * 0.62;
    c += 1.0 - abs(sin(q.x + q.y * 0.35 + fi));
    q = mat2(0.80, -0.60, 0.60, 0.80) * q * 1.21;
  }
  return pow(c / 3.0, 5.0) * 3.2;
}

float causticsAt(vec3 worldPos) {
  float depth = max(-worldPos.y, 0.0);
  vec2 onSurface = worldPos.xz - uSunDir.xz / uSunDir.y * worldPos.y;
  return causticPattern(onSurface * 0.85, uTime) * exp(-depth * 0.035);
}

// Illumination received by a submerged surface.
vec3 underwaterLight(vec3 albedo, vec3 n, vec3 v, vec3 worldPos, float gloss, float occlusion) {
  float depth = max(-worldPos.y, 0.0);
  vec3 sun = sunAtDepth(depth);
  float caustic = causticsAt(worldPos);
  float facing = max(dot(n, uSunDir), 0.0);
  vec3 skyFill = vec3(0.095, 0.340, 0.480) * exp(-depth * 0.016);
  vec3 deepFill = vec3(0.019, 0.092, 0.142) * exp(-depth * 0.012);
  float up = n.y * 0.5 + 0.5;
  vec3 ambient = mix(deepFill, skyFill, up * up) * 2.1;
  vec3 direct = sun * facing * (1.05 + 2.6 * caustic * smoothstep(0.0, 0.7, n.y));
  vec3 h = normalize(uSunDir + v);
  vec3 spec = sun * pow(max(dot(n, h), 0.0), 48.0) * gloss * (0.6 + caustic);
  float rim = pow(1.0 - max(dot(n, v), 0.0), 3.2);
  vec3 grazing = waterColor(reflect(-v, n), depth) * rim * 0.85;
  return (albedo * (ambient + direct) + spec + grazing) * occlusion;
}
`
