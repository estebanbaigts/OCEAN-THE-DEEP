/** Sum of Gerstner waves shared by the surface and the camera crossing it. */
export const wavesGlsl = /* glsl */ `
void gerstner(vec2 dir, float wavelength, float steepness, vec2 xz, float t, float spacing,
              inout vec3 offset, inout vec3 tangent, inout vec3 binormal) {
  // Drop waves the local grid is too coarse to sample, instead of letting them alias.
  steepness *= smoothstep(1.6, 3.2, wavelength / spacing);
  if (steepness <= 0.0) return;
  float k = 6.2831853 / wavelength;
  float c = sqrt(9.81 / k);
  vec2 d = normalize(dir);
  float f = k * (dot(d, xz) - c * t);
  float a = steepness / k;
  offset += vec3(d.x * a * cos(f), a * sin(f), d.y * a * cos(f));
  tangent += vec3(-d.x * d.x * steepness * sin(f), d.x * steepness * cos(f), -d.x * d.y * steepness * sin(f));
  binormal += vec3(-d.x * d.y * steepness * sin(f), d.y * steepness * cos(f), -d.y * d.y * steepness * sin(f));
}

void oceanWaves(vec2 xz, float t, float spacing, out vec3 offset, out vec3 normal) {
  offset = vec3(0.0);
  vec3 tangent = vec3(1.0, 0.0, 0.0);
  vec3 binormal = vec3(0.0, 0.0, 1.0);
  gerstner(vec2(1.0, 0.35), 58.0, 0.075, xz, t, spacing, offset, tangent, binormal);
  gerstner(vec2(0.62, 0.9), 31.0, 0.085, xz, t, spacing, offset, tangent, binormal);
  gerstner(vec2(-0.25, 1.0), 17.0, 0.095, xz, t, spacing, offset, tangent, binormal);
  gerstner(vec2(0.95, -0.4), 9.5, 0.095, xz, t, spacing, offset, tangent, binormal);
  gerstner(vec2(0.15, 0.8), 5.2, 0.085, xz, t, spacing, offset, tangent, binormal);
  normal = normalize(cross(binormal, tangent));
}
`

export const skyGlsl = /* glsl */ `
// Low warm sun over a deep blue sky with soft cloud streaks near the horizon.
vec3 skyColor(vec3 dir) {
  float h = max(dir.y, 0.0);
  vec3 color = mix(vec3(0.42, 0.52, 0.60), vec3(0.045, 0.145, 0.330), pow(h, 0.48));
  float sun = max(dot(dir, uSunDir), 0.0);
  color += vec3(1.0, 0.62, 0.32) * pow(sun, 9.0) * 0.38;
  color += vec3(1.0, 0.82, 0.55) * pow(sun, 220.0) * 1.6;
  color += vec3(1.0, 0.92, 0.75) * smoothstep(0.99935, 0.99965, sun) * 14.0;
  float cloud = fbm3(vec3(dir.x / (h + 0.12) * 1.3, dir.z / (h + 0.12) * 3.0, uTime * 0.006));
  color = mix(color, vec3(0.78, 0.74, 0.72), smoothstep(0.52, 0.82, cloud) * 0.45 * smoothstep(0.0, 0.12, h));
  return color;
}
`
