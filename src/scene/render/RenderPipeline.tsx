import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  DepthTexture,
  HalfFloatType,
  LinearFilter,
  Matrix4,
  Mesh,
  NearestFilter,
  PerspectiveCamera,
  ShaderMaterial,
  UnsignedIntType,
  Vector2,
  WebGLRenderTarget,
  type Scene,
  type WebGLRenderer,
} from 'three'
import { QUALITY, lowerTier, type QualitySettings } from '../../core/quality'
import { useExperience } from '../../core/store'
import { DEEP_Y, world } from '../../core/world'
import { sharedUniforms } from '../../shaders/uniforms'
import { FrameGovernor } from './governor'
import { SURFACE_LAYER } from './layers'
import { passVertex } from './passVertex'
import { blurFragment, brightFragment, compositeFragment, shaftFragment } from './shaders'

const BLOOM_LEVELS = 4

function fullScreenTriangle() {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2))
  return geometry
}

const colourTarget = () =>
  new WebGLRenderTarget(4, 4, { type: HalfFloatType, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter })

/**
 * The whole film finish in a few cheap passes: scene, half resolution light
 * shafts, a small bloom chain and one composite (waterline, tone mapping, grain).
 */
class Pipeline {
  private readonly scene: WebGLRenderTarget
  private readonly refraction: WebGLRenderTarget
  private readonly shafts = colourTarget()
  private readonly bloom = Array.from({ length: BLOOM_LEVELS }, colourTarget)
  /** Drawn with the film camera, so that every pass knows the real viewpoint. */
  private readonly quad = new Mesh(fullScreenTriangle())
  private readonly shaftMaterial: ShaderMaterial
  private readonly bright: ShaderMaterial
  private readonly down: ShaderMaterial
  private readonly up: ShaderMaterial
  private readonly composite: ShaderMaterial
  private readonly size = new Vector2()
  private readonly projectionInverse = { value: new Matrix4() }
  private readonly cameraWorld = { value: new Matrix4() }
  private width = 0
  private height = 0

  constructor(private readonly settings: QualitySettings) {
    this.quad.frustumCulled = false
    this.scene = new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples: settings.samples })
    const depth = new DepthTexture(4, 4, UnsignedIntType)
    depth.minFilter = depth.magFilter = NearestFilter
    this.scene.depthTexture = depth
    this.refraction = new WebGLRenderTarget(4, 4, { type: HalfFloatType })
    this.refraction.depthTexture = new DepthTexture(4, 4, UnsignedIntType)
    this.refraction.depthTexture.minFilter = this.refraction.depthTexture.magFilter = NearestFilter

    const make = (fragmentShader: string, uniforms: ShaderMaterial['uniforms'], extra: Partial<ShaderMaterial> = {}) =>
      Object.assign(new ShaderMaterial({ vertexShader: passVertex, fragmentShader, uniforms, depthTest: false, depthWrite: false }), extra)
    const rays = { uProjectionInverse: this.projectionInverse, uCameraWorld: this.cameraWorld }
    this.shaftMaterial = make(shaftFragment, { ...sharedUniforms, ...rays, uDepth: { value: depth } }, {
      defines: { SHAFT_STEPS: settings.shaftSteps },
    })
    const source = () => ({ uSource: { value: null }, uTexel: { value: new Vector2() }, uGain: { value: 1 } })
    this.bright = make(brightFragment, source())
    this.down = make(blurFragment, source())
    this.up = make(blurFragment, source(), { blending: AdditiveBlending, transparent: true })
    this.composite = make(compositeFragment, {
      ...sharedUniforms,
      ...rays,
      uScene: { value: this.scene.texture },
      uShafts: { value: this.shafts.texture },
      uShaftTexel: { value: new Vector2() },
      uBloom: { value: this.bloom[0].texture },
      uWet: { value: 0 },
      uAspect: { value: 1 },
    })
  }

  private resize(width: number, height: number) {
    if (width === this.width && height === this.height) return
    this.width = width
    this.height = height
    this.scene.setSize(width, height)
    this.refraction.setSize(Math.max(1, width >> 1), Math.max(1, height >> 1))
    const s = this.settings.shaftScale
    this.shafts.setSize(Math.max(1, Math.round(width * s)), Math.max(1, Math.round(height * s)))
    this.bloom.forEach((target, i) => target.setSize(Math.max(1, width >> (i + 1)), Math.max(1, height >> (i + 1))))
  }

  private pass(gl: WebGLRenderer, material: ShaderMaterial, target: WebGLRenderTarget | null, camera: PerspectiveCamera) {
    this.quad.material = material
    gl.setRenderTarget(target)
    gl.render(this.quad, camera)
  }

  private blur(gl: WebGLRenderer, material: ShaderMaterial, from: WebGLRenderTarget, to: WebGLRenderTarget, camera: PerspectiveCamera, gain = 1) {
    material.uniforms.uSource.value = from.texture
    material.uniforms.uTexel.value.set(1 / from.width, 1 / from.height)
    material.uniforms.uGain.value = gain
    this.pass(gl, material, to, camera)
  }

  render(gl: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, scale: number, wet: number) {
    gl.getDrawingBufferSize(this.size)
    this.resize(Math.max(2, Math.round(this.size.x * scale)), Math.max(2, Math.round(this.size.y * scale)))
    // From the air, first draw what is under water so that the surface can show it.
    const seeThrough = camera.position.y > -1.5
    sharedUniforms.uSeeThrough.value = 0
    if (seeThrough) {
      sharedUniforms.uRefraction.value = sharedUniforms.uCaustics.value
      sharedUniforms.uRefractionDepth.value = sharedUniforms.uCaustics.value
      camera.layers.disable(SURFACE_LAYER)
      sharedUniforms.uPointHeight.value = this.refraction.height
      gl.setRenderTarget(this.refraction)
      gl.render(scene, camera)
      camera.layers.enable(SURFACE_LAYER)
      sharedUniforms.uRefraction.value = this.refraction.texture
      sharedUniforms.uRefractionDepth.value = this.refraction.depthTexture!
      sharedUniforms.uInverseViewProjection.value.copy(camera.matrixWorld).multiply(camera.projectionMatrixInverse)
      sharedUniforms.uResolution.value.set(this.width, this.height)
      sharedUniforms.uSeeThrough.value = 1
    }
    sharedUniforms.uPointHeight.value = this.height
    gl.setRenderTarget(this.scene)
    gl.render(scene, camera)

    this.projectionInverse.value.copy(camera.projectionMatrixInverse)
    this.cameraWorld.value.copy(camera.matrixWorld)
    if (camera.position.y > DEEP_Y) this.pass(gl, this.shaftMaterial, this.shafts, camera)
    else {
      gl.setRenderTarget(this.shafts)
      gl.clear()
    }

    this.blur(gl, this.bright, this.scene, this.bloom[0], camera)
    for (let i = 1; i < BLOOM_LEVELS; i++) this.blur(gl, this.down, this.bloom[i - 1], this.bloom[i], camera)
    const clear = gl.autoClear
    gl.autoClear = false
    for (let i = BLOOM_LEVELS - 1; i > 0; i--) this.blur(gl, this.up, this.bloom[i], this.bloom[i - 1], camera, 0.75)
    gl.autoClear = clear

    this.composite.uniforms.uShaftTexel.value.set(1 / this.shafts.width, 1 / this.shafts.height)
    this.composite.uniforms.uWet.value = wet
    this.composite.uniforms.uAspect.value = camera.aspect
    this.pass(gl, this.composite, null, camera)
  }

  dispose() {
    this.scene.depthTexture?.dispose()
    this.refraction.depthTexture?.dispose()
    this.refraction.dispose()
    for (const target of [this.scene, this.shafts, ...this.bloom]) target.dispose()
    for (const m of [this.shaftMaterial, this.bright, this.down, this.up, this.composite]) m.dispose()
    this.quad.geometry.dispose()
  }
}

export function RenderPipeline() {
  const gl = useThree((s) => s.gl)
  const quality = useExperience((s) => s.quality)
  const pipeline = useMemo(() => new Pipeline(QUALITY[quality]), [quality])
  const governor = useMemo(() => new FrameGovernor(), [])
  useEffect(() => () => pipeline.dispose(), [pipeline])

  const camera = useThree((s) => s.camera)
  useEffect(() => void camera.layers.enable(SURFACE_LAYER), [camera])

  useFrame(({ scene }, delta) => {
    const decision = governor.sample(delta)
    if (decision?.demote) {
      const state = useExperience.getState()
      if (!state.qualityLocked && state.quality !== 'low') useExperience.setState({ quality: lowerTier(state.quality) })
    }
    world.wet = Math.max(0, world.wet - delta * 0.38)
    pipeline.render(gl, scene, camera as PerspectiveCamera, governor.scale, world.wet)
  }, 1)

  return null
}
