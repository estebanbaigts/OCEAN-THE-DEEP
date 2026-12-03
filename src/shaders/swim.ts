/**
 * Cetacean locomotion: a vertical travelling wave whose amplitude grows towards
 * the tail, plus fluke pitch and slow flipper sculling. Evaluated per vertex in
 * the whale's own frame, so it scales with the animal.
 */
export const swimGlsl = /* glsl */ `
uniform float uSwimPhase;
uniform float uSwimAmplitude;
uniform float uBend;
uniform float uLength;
uniform vec3 uFlipperRoot;
uniform vec2 uScull; // swing, resting bias
uniform vec3 uFluke; // hinge height, distance of the hinge from the tail tip, easing

uniform vec3 uFeed; // gape, filling wave, pouch fullness

attribute vec2 aFlipper; // weight, side
attribute vec2 aJaw; // lower jaw, rostrum

float swimOffset(float z) {
  float s = clamp(0.5 - z / uLength, -0.05, 1.12);
  float envelope = 0.055 - 0.30 * s + 1.245 * s * s;
  return uSwimAmplitude * envelope * sin(uSwimPhase - s * 3.9);
}

mat3 rotationAbout(vec3 axis, float angle) {
  float c = cos(angle);
  float s = sin(angle);
  float t = 1.0 - c;
  return mat3(
    t * axis.x * axis.x + c,          t * axis.x * axis.y + s * axis.z, t * axis.x * axis.z - s * axis.y,
    t * axis.x * axis.y - s * axis.z, t * axis.y * axis.y + c,          t * axis.y * axis.z + s * axis.x,
    t * axis.x * axis.z + s * axis.y, t * axis.y * axis.z - s * axis.x, t * axis.z * axis.z + c);
}

vec3 turnYZ(vec3 p, vec2 hinge, float angle) {
  float c = cos(angle);
  float s = sin(angle);
  vec2 d = p.yz - hinge;
  return vec3(p.x, hinge.x + d.x * c - d.y * s, hinge.y + d.x * s + d.y * c);
}

// Lunge feeding: where a rest-pose point goes as the mouth opens and the throat pouch fills.
vec3 feedPoint(vec3 r) {
  vec3 q = r;
  q.x *= 1.0 + 0.18 * uFeed.x * aJaw.x * sin(3.14159 * clamp((r.z - 6.3) / 6.2, 0.0, 1.0)); // mandibles bow out
  q = turnYZ(q, vec2(-0.25, 6.3), radians(68.0) * uFeed.x * aJaw.x);
  q = turnYZ(q, vec2(0.30, 6.5), -radians(12.0) * uFeed.x * aJaw.y);
  float front = mix(12.5, -6.0, uFeed.y); // the water travels backwards
  float along = smoothstep(-2.0, 3.5, r.z) * (1.0 - smoothstep(9.5, 12.4, r.z)) * smoothstep(front, front + 4.0, r.z);
  float rim = 0.15 + 0.4 * smoothstep(6.5, 8.5, r.z);
  float below = smoothstep(0.0, 1.3, rim - r.y) * mix(1.0, aJaw.x, smoothstep(7.2, 8.5, r.z));
  float swell = along * below * min(3.0 * uFeed.y, 1.0) * uFeed.z;
  float x = clamp(r.x, -1.5, 1.5); // the flippers ride on their roots
  q.x += 0.5 * x * swell;
  q.y -= 2.9 * swell * sqrt(max(1.0 - (x / 1.75) * (x / 1.75), 0.0));
  return q;
}

void swimDeform(inout vec3 p, inout vec3 n) {
  if (aFlipper.x > 0.0) {
    float side = aFlipper.y;
    float scull = (uScull.x * sin(uSwimPhase * 0.5 + side * 0.6) + uScull.y) * aFlipper.x;
    vec3 root = vec3(side * uFlipperRoot.x, uFlipperRoot.yz);
    mat3 r = rotationAbout(vec3(0.0, 0.0, 1.0), scull * side);
    p = root + r * (p - root);
    n = r * n;
  }

  if (uFeed.x + uFeed.y * uFeed.z > 0.0) {
    vec3 moved = feedPoint(position);
    p += moved - position;
    if (aFlipper.x == 0.0) {
      // The normal of the deformed skin, from two nearby points of the rest surface.
      vec3 t1 = normalize(cross(normal, abs(normal.x) < 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0)));
      vec3 t2 = cross(normal, t1);
      n = normalize(cross(feedPoint(position + 0.05 * t1) - moved, feedPoint(position + 0.05 * t2) - moved));
    }
  }

  // Fluke pitch moves the flukes and the tip of the tail stock together.
  vec3 hinge = vec3(0.0, uFluke.x, -0.5 * uLength + uFluke.y);
  float weight = smoothstep(0.0, uFluke.z, hinge.z - p.z);
  if (weight > 0.0) {
    mat3 r = rotationAbout(vec3(1.0, 0.0, 0.0), 0.30 * cos(uSwimPhase - 4.5));
    p = mix(p, hinge + r * (p - hinge), weight);
    n = normalize(mix(n, r * n, weight));
  }

  // Carry each cross section with the spine and tilt it with the local slope.
  float z = p.z;
  float slope = (swimOffset(z + 0.25) - swimOffset(z - 0.25)) / 0.5;
  float angle = atan(slope);
  float c = cos(angle);
  float s = sin(angle);
  float y = p.y;
  p.y = swimOffset(z) + y * c;
  p.z = z - y * s;
  n = vec3(n.x, n.y * c + n.z * s, n.z * c - n.y * s);

  // Turning: the spine curves smoothly towards the inside of the path.
  p.x += uBend * p.z * p.z;
  n = normalize(vec3(n.x, n.y, n.z - 2.0 * uBend * p.z * n.x));
}
`
