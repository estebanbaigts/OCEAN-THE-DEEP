import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Camera,
  DataTexture,
  FloatType,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  NearestFilter,
  RepeatWrapping,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  Color,
  WebGLRenderTarget,
  type TextureDataType,
  type WebGLRenderer,
} from 'three'
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js'
import type { QualitySettings } from '../../core/quality'
import { sharedUniforms } from '../../shaders/uniforms'
import { passVertex } from '../render/passVertex'
import { SEEDS } from './seaState'
import { cascades, CHOPPINESS, GRAVITY, initialSpectrum, LOOP_SECONDS, type Cascade } from './spectrum'

const spectrumFragment = /* glsl */ `
layout(location = 1) out highp vec4 secondColor;
uniform sampler2D uInitial;
uniform float uSize;
uniform float uPatchSize;
uniform float uClock;
varying vec2 vUv;

vec2 times_i(vec2 a) { return vec2(-a.y, a.x); }

void main() {
  vec2 n = floor(gl_FragCoord.xy);
  vec2 index = mix(n, n - uSize, step(uSize * 0.5, n));
  vec2 k = index * 6.2831853 / uPatchSize;
  float len = max(length(k), 1e-5);
  float base = 6.2831853 / ${LOOP_SECONDS.toFixed(1)};
  float omega = floor(sqrt(${GRAVITY} * len) / base) * base;
  float c = cos(omega * uClock);
  float s = sin(omega * uClock);
  vec4 h0 = texelFetch(uInitial, ivec2(n), 0);
  vec2 h = vec2(h0.x * c - h0.y * s, h0.x * s + h0.y * c) + vec2(h0.z * c + h0.w * s, -h0.z * s + h0.w * c);
  // Texture lookups read texel n at (n + 0.5): shift the field by that half texel.
  float half_ = 3.14159265 * (index.x + index.y) / uSize;
  h = vec2(h.x * cos(half_) - h.y * sin(half_), h.x * sin(half_) + h.y * cos(half_));

  vec2 dx = times_i(h) * (k.x / len);
  vec2 dz = times_i(h) * (k.y / len);
  vec2 slopeX = times_i(h) * k.x;
  vec2 slopeZ = times_i(h) * k.y;
  vec2 dxx = -h * (k.x * k.x / len);
  vec2 dzz = -h * (k.y * k.y / len);
  vec2 dxz = -h * (k.x * k.y / len);
  // Two real fields travel in each complex pair.
  gl_FragColor = vec4(dx + times_i(dz), h + times_i(dxz));
  secondColor = vec4(slopeX + times_i(slopeZ), dxx + times_i(dzz));
}
`

const fftFragment = /* glsl */ `
layout(location = 1) out highp vec4 secondColor;
uniform sampler2D uFirst;
uniform sampler2D uSecond;
uniform float uSize;
uniform float uSpan;
uniform bool uHorizontal;

vec2 mul(vec2 a, vec2 b) { return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x); }

void main() {
  float index = floor(uHorizontal ? gl_FragCoord.x : gl_FragCoord.y);
  float even = floor(index / uSpan) * uSpan * 0.5 + mod(index, uSpan * 0.5);
  ivec2 here = ivec2(gl_FragCoord.xy);
  ivec2 a = uHorizontal ? ivec2(int(even), here.y) : ivec2(here.x, int(even));
  ivec2 b = a + (uHorizontal ? ivec2(int(uSize * 0.5), 0) : ivec2(0, int(uSize * 0.5)));
  float angle = 6.2831853 * index / uSpan;
  vec2 w = vec2(cos(angle), sin(angle));
  vec4 p = texelFetch(uFirst, a, 0);
  vec4 q = texelFetch(uFirst, b, 0);
  gl_FragColor = vec4(p.xy + mul(w, q.xy), p.zw + mul(w, q.zw));
  p = texelFetch(uSecond, a, 0);
  q = texelFetch(uSecond, b, 0);
  secondColor = vec4(p.xy + mul(w, q.xy), p.zw + mul(w, q.zw));
}
`

const assembleFragment = /* glsl */ `
layout(location = 1) out highp vec4 secondColor;
uniform sampler2D uFirst;
uniform sampler2D uSecond;
uniform sampler2D uPrevious;
uniform float uFade;
varying vec2 vUv;

void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  vec4 a = texelFetch(uFirst, here, 0);
  vec4 b = texelFetch(uSecond, here, 0);
  float lambda = ${CHOPPINESS.toFixed(2)};
  vec3 displacement = vec3(a.x * lambda, a.z, a.y * lambda);
  vec2 stretch = b.zw * lambda;
  float shear = a.w * lambda;
  // Where the surface folds onto itself, the crest breaks and leaves foam behind.
  float jacobian = (1.0 + stretch.x) * (1.0 + stretch.y) - shear * shear;
  float previous = textureLod(uPrevious, vUv, 0.0).a;
  float foam = max(previous * uFade, clamp((0.42 - jacobian) * 2.2, 0.0, 1.0));
  gl_FragColor = vec4(displacement, foam);
  secondColor = vec4(b.xy, stretch);
}
`

const causticVertex = /* glsl */ `
uniform sampler2D uOceanDeriv1;
uniform sampler2D uOceanDeriv2;
uniform vec3 uPatch;
uniform vec3 uSunDir;
uniform float uDetail;
varying vec2 vFlat;
varying vec2 vBent;

const float FOCAL_DEPTH = 5.0;

void main() {
  vec2 uvTile = position.xy;
  vec2 xz = uvTile * uPatch.y;
  vec2 slope = textureLod(uOceanDeriv1, uvTile, 0.0).xy + textureLod(uOceanDeriv2, uvTile * floor(uPatch.y / uPatch.z + 0.5), 1.0).xy * uDetail;
  vec3 normal = normalize(vec3(-slope.x, 1.0, -slope.y));
  vec3 ray = refract(-uSunDir, normal, 0.75);
  vec3 calm = refract(-uSunDir, vec3(0.0, 1.0, 0.0), 0.75);
  vec2 shift = ray.xz * (FOCAL_DEPTH / -ray.y) - calm.xz * (FOCAL_DEPTH / -calm.y);
  vFlat = xz;
  vBent = xz + shift;
  gl_Position = vec4((uvTile + shift / uPatch.y) * 2.0 - 1.0, 0.0, 1.0);
}
`

const causticFragment = /* glsl */ `
varying vec2 vFlat;
varying vec2 vBent;

float area(vec2 p) {
  vec2 a = dFdx(p);
  vec2 b = dFdy(p);
  return abs(a.x * b.y - a.y * b.x);
}

void main() {
  // Light is conserved: where refraction squeezes the mesh, the water glows.
  float focus = area(vFlat) / max(area(vBent), 1e-7);
  gl_FragColor = vec4(vec3(min(focus, 8.0) * 0.5), 1.0);
}
`

interface Tile {
  cascade: Cascade
  initial: DataTexture
  work: [WebGLRenderTarget, WebGLRenderTarget]
  output: [WebGLRenderTarget, WebGLRenderTarget]
  current: 0 | 1
}

function workTarget(size: number, type: TextureDataType) {
  return new WebGLRenderTarget(size, size, { count: 2, type, depthBuffer: false, minFilter: NearestFilter, magFilter: NearestFilter })
}

function outputTarget(size: number, anisotropy: number) {
  const target = new WebGLRenderTarget(size, size, { count: 2, type: HalfFloatType, depthBuffer: false })
  for (const texture of target.textures) {
    texture.wrapS = texture.wrapT = RepeatWrapping
    texture.magFilter = LinearFilter
    texture.minFilter = LinearMipmapLinearFilter
    texture.generateMipmaps = true
    texture.anisotropy = anisotropy
  }
  return target
}

/** FFT ocean: displacement, slopes, foam and underwater caustics, all computed on the GPU. */
export class OceanSimulation {
  private readonly tiles: Tile[]
  private readonly quad = new FullScreenQuad()
  private readonly spectrum: ShaderMaterial
  private readonly fft: ShaderMaterial
  private readonly assemble: ShaderMaterial
  private readonly caustics: ShaderMaterial
  private readonly causticTarget: WebGLRenderTarget
  private readonly causticScene = new Scene()
  private readonly causticGeometry: BufferGeometry
  private readonly camera = new Camera()
  private frame = 0

  constructor(
    private readonly renderer: WebGLRenderer,
    private readonly settings: QualitySettings,
  ) {
    const size = settings.oceanResolution
    const type = renderer.extensions.has('EXT_color_buffer_float') ? FloatType : HalfFloatType
    const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
    this.tiles = cascades(settings.oceanCascades).map((cascade, i) => {
      const initial = new DataTexture(initialSpectrum(size, cascade, SEEDS[i]), size, size, RGBAFormat, FloatType)
      initial.needsUpdate = true
      return {
        cascade,
        initial,
        work: [workTarget(size, type), workTarget(size, type)],
        output: [outputTarget(size, anisotropy), outputTarget(size, anisotropy)],
        current: 0,
      }
    })
    const make = (fragmentShader: string, uniforms: ShaderMaterial['uniforms']) =>
      new ShaderMaterial({ vertexShader: passVertex, fragmentShader, uniforms, depthTest: false, depthWrite: false })
    this.spectrum = make(spectrumFragment, { uInitial: { value: null }, uSize: { value: size }, uPatchSize: { value: 1 }, uClock: { value: 0 } })
    this.fft = make(fftFragment, { uFirst: { value: null }, uSecond: { value: null }, uSize: { value: size }, uSpan: { value: 2 }, uHorizontal: { value: true } })
    this.assemble = make(assembleFragment, { uFirst: { value: null }, uSecond: { value: null }, uPrevious: { value: null }, uFade: { value: 0.97 } })

    this.causticTarget = new WebGLRenderTarget(settings.causticResolution, settings.causticResolution, { type: HalfFloatType, depthBuffer: false })
    const texture = this.causticTarget.texture
    texture.wrapS = texture.wrapT = RepeatWrapping
    texture.minFilter = LinearMipmapLinearFilter
    texture.generateMipmaps = true
    this.causticGeometry = causticGrid(settings.causticResolution / 2)
    this.caustics = new ShaderMaterial({
      vertexShader: causticVertex,
      fragmentShader: causticFragment,
      uniforms: {
        uOceanDeriv1: sharedUniforms.uOceanDeriv1,
        uOceanDeriv2: sharedUniforms.uOceanDeriv2,
        uPatch: sharedUniforms.uPatch,
        uSunDir: sharedUniforms.uSunDir,
        uDetail: { value: settings.oceanCascades === 3 ? 0.35 : 0 },
      },
      blending: AdditiveBlending,
      depthTest: false,
      depthWrite: false,
      transparent: true,
    })
    const mesh = new Mesh(this.causticGeometry, this.caustics)
    mesh.frustumCulled = false
    this.causticScene.add(mesh)

    const patches = cascades(3).map((c) => c.patch)
    sharedUniforms.uPatch.value.set(patches[0], patches[1], patches[2])
  }

  private draw(material: ShaderMaterial, target: WebGLRenderTarget) {
    this.quad.material = material
    this.renderer.setRenderTarget(target)
    this.quad.render(this.renderer)
  }

  update(time: number, delta: number) {
    const { renderer, settings } = this
    const previousTarget = renderer.getRenderTarget()
    const clock = time % LOOP_SECONDS
    this.assemble.uniforms.uFade.value = Math.exp(-delta * 0.55)

    this.tiles.forEach((tile, i) => {
      this.spectrum.uniforms.uInitial.value = tile.initial
      this.spectrum.uniforms.uPatchSize.value = tile.cascade.patch
      this.spectrum.uniforms.uClock.value = clock
      this.draw(this.spectrum, tile.work[0])
      let from = 0
      for (const horizontal of [true, false]) {
        for (let span = 2; span <= settings.oceanResolution; span *= 2) {
          const u = this.fft.uniforms
          u.uFirst.value = tile.work[from].textures[0]
          u.uSecond.value = tile.work[from].textures[1]
          u.uSpan.value = span
          u.uHorizontal.value = horizontal
          from = 1 - from
          this.draw(this.fft, tile.work[from])
        }
      }
      const next = tile.current === 0 ? 1 : 0
      this.assemble.uniforms.uFirst.value = tile.work[from].textures[0]
      this.assemble.uniforms.uSecond.value = tile.work[from].textures[1]
      this.assemble.uniforms.uPrevious.value = tile.output[tile.current].textures[0]
      this.draw(this.assemble, tile.output[next])
      tile.current = next
      const [disp, deriv] = tile.output[next].textures
      const keys = [
        ['uOceanDisp0', 'uOceanDeriv0'],
        ['uOceanDisp1', 'uOceanDeriv1'],
        ['uOceanDisp2', 'uOceanDeriv2'],
      ] as const
      sharedUniforms[keys[i][0]].value = disp
      sharedUniforms[keys[i][1]].value = deriv
    })

    if (this.frame++ % settings.causticInterval === 0) {
      const colour = renderer.getClearColor(new Color())
      const alpha = renderer.getClearAlpha()
      // The texture must not be bound for reading while it is being written.
      sharedUniforms.uCaustics.value = this.tiles[0].initial
      renderer.setRenderTarget(this.causticTarget)
      renderer.setClearColor(0x000000, 1)
      renderer.clear()
      renderer.render(this.causticScene, this.camera)
      renderer.setClearColor(colour, alpha)
    }
    sharedUniforms.uCaustics.value = this.causticTarget.texture
    renderer.setRenderTarget(previousTarget)
  }

  dispose() {
    for (const tile of this.tiles) {
      tile.initial.dispose()
      tile.work.forEach((t) => t.dispose())
      tile.output.forEach((t) => t.dispose())
    }
    for (const material of [this.spectrum, this.fft, this.assemble, this.caustics]) material.dispose()
    this.causticTarget.dispose()
    this.causticGeometry.dispose()
    this.quad.dispose()
  }
}

/** Grid slightly larger than the tile, so that displaced light still covers its edges. */
function causticGrid(segments: number) {
  const margin = 0.08
  const positions = new Float32Array((segments + 1) ** 2 * 3)
  const index = new Uint32Array(segments * segments * 6)
  let k = 0
  for (let j = 0; j <= segments; j++) {
    for (let i = 0; i <= segments; i++, k++) {
      positions.set([-margin + (i / segments) * (1 + 2 * margin), -margin + (j / segments) * (1 + 2 * margin), 0], k * 3)
    }
  }
  k = 0
  for (let j = 0; j < segments; j++) {
    for (let i = 0; i < segments; i++, k += 6) {
      const a = j * (segments + 1) + i
      const c = a + segments + 1
      index.set([a, a + 1, c, a + 1, c + 1, c], k)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(positions, 3))
  geometry.setIndex(new BufferAttribute(index, 1))
  return geometry
}
