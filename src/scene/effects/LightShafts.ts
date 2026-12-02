import { Effect, EffectAttribute } from 'postprocessing'
import { Matrix4, PerspectiveCamera, Uniform, Vector3, WebGLRenderer, WebGLRenderTarget } from 'three'
import { noiseGlsl } from '../../shaders/ocean'
import { SUN_DIRECTION, world } from '../../core/world'

const fragmentShader = /* glsl */ `
uniform mat4 uProjectionInverse;
uniform mat4 uCameraWorld;
uniform vec3 uCameraPos;
uniform vec3 uSunDir;
uniform float uClock;
uniform float uStrength;

${noiseGlsl}

// Light gathered by the waves, looked up where the sun ray crossed the surface.
float shaftDensity(vec3 p) {
  vec2 q = p.xz - uSunDir.xz / uSunDir.y * p.y;
  float a = noise3(vec3(q * 0.17, uClock * 0.16));
  float b = noise3(vec3(q * 0.47 + 13.0, uClock * 0.23));
  return pow(a * 0.68 + b * 0.32, 5.0) * 4.6;
}

void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
  if (uCameraPos.y > 0.0) {
    outputColor = inputColor;
    return;
  }
  vec4 view = uProjectionInverse * vec4(uv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
  view /= view.w;
  vec3 target = (uCameraWorld * view).xyz;
  vec3 ray = target - uCameraPos;
  float far = length(ray);
  ray /= far;
  float reach = min(far, 70.0);
  if (ray.y > 0.0) reach = min(reach, -uCameraPos.y / ray.y);

  float stepSize = reach / float(SHAFT_STEPS);
  float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  float light = 0.0;
  for (int i = 0; i < SHAFT_STEPS; i++) {
    float d = (float(i) + jitter) * stepSize;
    vec3 p = uCameraPos + ray * d;
    light += shaftDensity(p) * exp(p.y * 0.052) * exp(-d * 0.028) * smoothstep(0.5, 6.0, d);
  }
  light *= stepSize;

  float toSun = max(dot(ray, uSunDir), 0.0);
  float phase = 0.28 + 1.5 * pow(toSun, 4.0) + 0.18 * max(ray.y, 0.0);
  vec3 tint = vec3(0.30, 0.74, 0.82);
  outputColor = vec4(inputColor.rgb + tint * light * phase * uStrength, inputColor.a);
}
`

/** Ray marched volumetric sunlight, occluded by the scene depth. */
export class LightShaftsEffect extends Effect {
  constructor(
    private readonly camera: PerspectiveCamera,
    steps: number,
  ) {
    super('LightShaftsEffect', fragmentShader, {
      attributes: EffectAttribute.DEPTH,
      defines: new Map([['SHAFT_STEPS', String(steps)]]),
      uniforms: new Map<string, Uniform>([
        ['uProjectionInverse', new Uniform(new Matrix4())],
        ['uCameraWorld', new Uniform(new Matrix4())],
        ['uCameraPos', new Uniform(new Vector3())],
        ['uSunDir', new Uniform(SUN_DIRECTION)],
        ['uClock', new Uniform(0)],
        ['uStrength', new Uniform(0.047)],
      ]),
    })
  }

  override update(_renderer: WebGLRenderer, _input: WebGLRenderTarget) {
    const u = this.uniforms
    ;(u.get('uProjectionInverse')!.value as Matrix4).copy(this.camera.projectionMatrixInverse)
    ;(u.get('uCameraWorld')!.value as Matrix4).copy(this.camera.matrixWorld)
    ;(u.get('uCameraPos')!.value as Vector3).copy(this.camera.position)
    u.get('uClock')!.value = world.time
  }
}
