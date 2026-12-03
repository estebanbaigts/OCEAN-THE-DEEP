/** Steps shared by the preparation of the textured whale models (humpback and sperm whale). */
import { Document, NodeIO } from '@gltf-transform/core'
import { MeshoptSimplifier } from 'meshoptimizer'
import { execFileSync } from 'node:child_process'

export const SIZE = 2048

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }

/** Smooth normals across vertices sharing a position, so UV seams stay invisible. */
export function smoothNormals({ positions, indices }) {
  const seen = new Map()
  const weld = Uint32Array.from({ length: positions.length / 3 }, (_, i) => {
    const key = `${Math.round(positions[i * 3] * 2e4)},${Math.round(positions[i * 3 + 1] * 2e4)},${Math.round(positions[i * 3 + 2] * 2e4)}`
    if (!seen.has(key)) seen.set(key, i)
    return seen.get(key)
  })
  const sum = new Float64Array(positions.length)
  for (let f = 0; f < indices.length; f += 3) {
    const [a, b, c] = [indices[f], indices[f + 1], indices[f + 2]]
    const ux = positions[b * 3] - positions[a * 3], uy = positions[b * 3 + 1] - positions[a * 3 + 1], uz = positions[b * 3 + 2] - positions[a * 3 + 2]
    const vx = positions[c * 3] - positions[a * 3], vy = positions[c * 3 + 1] - positions[a * 3 + 1], vz = positions[c * 3 + 2] - positions[a * 3 + 2]
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]
    for (const v of [a, b, c]) for (let k = 0; k < 3; k++) sum[weld[v] * 3 + k] += n[k]
  }
  const normals = new Float32Array(positions.length)
  for (let i = 0; i < positions.length / 3; i++) {
    const j = weld[i] * 3
    const l = Math.hypot(sum[j], sum[j + 1], sum[j + 2]) || 1
    for (let k = 0; k < 3; k++) normals[i * 3 + k] = sum[j + k] / l
  }
  return normals
}

/** A source texture as raw RGB at the size of the runtime maps. */
export function readImage(path) {
  const raw = execFileSync('ffmpeg', ['-loglevel', 'error', '-i', path, '-vf', `scale=${SIZE}:${SIZE}:flags=area`,
    '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: SIZE * SIZE * 4 })
  if (raw.length !== SIZE * SIZE * 3) throw new Error(`could not read ${path}`)
  return raw
}

const toLinear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
const toSrgb = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)

/**
 * Rasterises the meshes in UV space, in order: the source's colours, brought to `exposure` (linear
 * light), and its own normals, tangents and relief, written in object space. With `mirrored`, both
 * flanks share the maps: the normals are those of the +x side, which the shader flips for the other.
 * Source values above `knee` (0 to 255) are softened, for paint that would glare under a lamp.
 * `paint` may repaint a source texel (three bytes) knowing where on the animal it lies.
 */
export function bakeSkin(meshes, { colour, relief, exposure, mirrored = false, knee = 255, paint = null }) {
  const exposed = Float32Array.from({ length: 256 }, (_, i) => toSrgb(toLinear((i > knee ? knee + (i - knee) * 0.25 : i) / 255) * exposure))
  const albedoMap = new Float32Array(SIZE * SIZE * 3)
  const normalMap = new Float32Array(SIZE * SIZE * 3)
  const covered = new Uint8Array(SIZE * SIZE)
  for (const mesh of meshes) {
    const { positions, uvs, indices, sourceNormals: sn, tangents: st } = mesh
    for (let f = 0; f < indices.length; f += 3) {
      const v = [indices[f], indices[f + 1], indices[f + 2]]
      const xs = v.map((i) => uvs[i * 2] * SIZE - 0.5)
      const ys = v.map((i) => uvs[i * 2 + 1] * SIZE - 0.5)
      const area = (xs[1] - xs[0]) * (ys[2] - ys[0]) - (xs[2] - xs[0]) * (ys[1] - ys[0])
      if (Math.abs(area) < 1e-9) continue
      const flip = mirrored && positions[v[0] * 3] + positions[v[1] * 3] + positions[v[2] * 3] < 0 ? -1 : 1
      for (let y = Math.max(0, Math.floor(Math.min(...ys))); y <= Math.min(SIZE - 1, Math.ceil(Math.max(...ys))); y++) {
        for (let x = Math.max(0, Math.floor(Math.min(...xs))); x <= Math.min(SIZE - 1, Math.ceil(Math.max(...xs))); x++) {
          const w0 = ((xs[1] - x) * (ys[2] - y) - (xs[2] - x) * (ys[1] - y)) / area
          const w1 = ((xs[2] - x) * (ys[0] - y) - (xs[0] - x) * (ys[2] - y)) / area
          const w2 = 1 - w0 - w1
          if (w0 < -0.35 || w1 < -0.35 || w2 < -0.35) continue
          const t = y * SIZE + x
          const inside = w0 >= 0 && w1 >= 0 && w2 >= 0
          // The +x side comes first and keeps the texels it shares.
          if (covered[t] && (!inside || (mirrored && covered[t] === 2))) continue
          const at = (a, k, size) => w0 * a[v[0] * size + k] + w1 * a[v[1] * size + k] + w2 * a[v[2] * size + k]
          const n = [at(sn, 0, 3), at(sn, 1, 3), at(sn, 2, 3)]
          const g = [at(st, 0, 4), at(st, 1, 4), at(st, 2, 4)]
          const w = st[v[0] * 4 + 3]
          const b = [(n[1] * g[2] - n[2] * g[1]) * w, (n[2] * g[0] - n[0] * g[2]) * w, (n[0] * g[1] - n[1] * g[0]) * w]
          const r = [0, 1, 2].map((k) => (relief[t * 3 + k] / 255) * 2 - 1)
          const o = [0, 1, 2].map((k) => g[k] * r[0] + b[k] * r[1] + n[k] * r[2])
          o[0] *= flip
          const l = Math.hypot(...o) || 1
          const texel = [colour[t * 3], colour[t * 3 + 1], colour[t * 3 + 2]]
          const painted = paint ? paint(texel, [at(positions, 0, 3), at(positions, 1, 3), at(positions, 2, 3)]) : texel
          for (let k = 0; k < 3; k++) {
            normalMap[t * 3 + k] = (o[k] / l) * 0.5 + 0.5
            albedoMap[t * 3 + k] = exposed[painted[k]]
          }
          covered[t] = inside ? 2 : 1
        }
      }
    }
  }
  // Bleeds island borders outwards so mipmaps never pick up empty texels.
  for (let pass = 0; pass < 16; pass++) {
    const grown = []
    for (let t = 0; t < SIZE * SIZE; t++) {
      if (covered[t]) continue
      for (const o of [-1, 1, -SIZE, SIZE]) {
        const u = t + o
        if (u >= 0 && u < SIZE * SIZE && covered[u]) { grown.push([t, u]); break }
      }
    }
    for (const [t, u] of grown) {
      covered[t] = 1
      for (let k = 0; k < 3; k++) { albedoMap[t * 3 + k] = albedoMap[u * 3 + k]; normalMap[t * 3 + k] = normalMap[u * 3 + k] }
    }
  }
  return { albedoMap, normalMap }
}

export function writeImage(map, path, quality) {
  const bytes = Buffer.from(Uint8Array.from(map, (v) => Math.round(clamp(v) * 255)))
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${SIZE}x${SIZE}`, '-i', '-',
    '-pix_fmt', 'yuvj444p', '-q:v', String(quality), path], { input: bytes })
}

/** A coarser copy of a mesh. A per-vertex `flipper` pair, when the mesh has one, follows its vertices. */
export async function simplify(mesh, targetTriangles, tolerance, weights) {
  await MeshoptSimplifier.ready
  const normals = smoothNormals(mesh)
  const attributes = new Float32Array((mesh.positions.length / 3) * 5)
  for (let i = 0; i < mesh.positions.length / 3; i++) {
    attributes.set(normals.subarray(i * 3, i * 3 + 3), i * 5)
    attributes.set(mesh.uvs.subarray(i * 2, i * 2 + 2), i * 5 + 3)
  }
  const [indices, error] = MeshoptSimplifier.simplifyWithAttributes(
    mesh.indices, mesh.positions, 3, attributes, 5, weights, null, targetTriangles * 3, tolerance,
  )
  const remap = new Map()
  const compact = Uint32Array.from(indices, (i) => {
    if (!remap.has(i)) remap.set(i, remap.size)
    return remap.get(i)
  })
  const pick = (array, size) => {
    const result = new Float32Array(remap.size * size)
    for (const [from, to] of remap) result.set(array.subarray(from * size, from * size + size), to * size)
    return result
  }
  return {
    positions: pick(mesh.positions, 3), normals: pick(normals, 3), uvs: pick(mesh.uvs, 2),
    flipper: mesh.flipper && pick(mesh.flipper, 2), indices: compact, error,
  }
}

/** One .glb holding a node per part, flipper weights in the second UV set. */
export async function writeGlb(path, parts) {
  const doc = new Document()
  const buffer = doc.createBuffer()
  const scene = doc.createScene()
  for (const [name, data] of parts) {
    const accessor = (type, array) => doc.createAccessor().setBuffer(buffer).setType(type).setArray(array)
    const primitive = doc.createPrimitive()
      .setAttribute('POSITION', accessor('VEC3', data.positions))
      .setAttribute('NORMAL', accessor('VEC3', data.normals))
      .setAttribute('TEXCOORD_0', accessor('VEC2', data.uvs))
      .setAttribute('TEXCOORD_1', accessor('VEC2', data.flipper))
      .setIndices(accessor('SCALAR', data.indices))
    scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(primitive)))
  }
  await new NodeIO().write(path, doc)
}
