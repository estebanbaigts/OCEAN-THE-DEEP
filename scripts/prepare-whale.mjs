/**
 * Turns the downloaded "Model 93A - Blue Whale Mesh" (DigitalLife3D, CC BY-NC 4.0)
 * into the runtime assets in public/models/blue-whale/:
 *
 *   - three levels of detail (positions, normals, UVs, flipper and jaw weights)
 *   - an object-space normal map carrying the relief of the 1.1 M triangle original
 *   - a skin colour map painted procedurally, since the source has no texture
 *
 * Usage: node scripts/prepare-whale.mjs <folder containing scene.gltf>
 */
import { Document, NodeIO } from '@gltf-transform/core'
import { MeshoptSimplifier } from 'meshoptimizer'
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const source = process.argv[2]
if (!source) {
  console.error('Usage: node scripts/prepare-whale.mjs <folder containing scene.gltf>')
  process.exit(1)
}
const out = fileURLToPath(new URL('../public/models/blue-whale/', import.meta.url))
mkdirSync(out, { recursive: true })

const LENGTH = 25
const SIZE = 2048

/* ---------------------------------------------------------------- read ---- */

const document = await new NodeIO().read(join(source, 'scene.gltf'))
const bodyParts = []
const eyeParts = []
for (const node of document.getRoot().listNodes()) {
  for (const primitive of node.getMesh()?.listPrimitives() ?? []) {
    const eye = primitive.getMaterial()?.getName() === 'Material.002'
    ;(eye ? eyeParts : bodyParts).push({ primitive, matrix: node.getWorldMatrix() })
  }
}

function merge(parts) {
  const positions = []
  const uvs = []
  const indices = []
  for (const { primitive, matrix: m } of parts) {
    const base = positions.length / 3
    const p = primitive.getAttribute('POSITION')
    const t = primitive.getAttribute('TEXCOORD_0')
    const v = [0, 0, 0]
    const uv = [0, 0]
    for (let i = 0; i < p.getCount(); i++) {
      p.getElement(i, v)
      t.getElement(i, uv)
      for (let r = 0; r < 3; r++) positions.push(m[r] * v[0] + m[4 + r] * v[1] + m[8 + r] * v[2] + m[12 + r])
      uvs.push(uv[0], uv[1])
    }
    const index = primitive.getIndices()
    for (let i = 0; i < index.getCount(); i++) indices.push(base + index.getScalar(i))
  }
  return { positions: Float32Array.from(positions), uvs: Float32Array.from(uvs), indices: Uint32Array.from(indices) }
}

const body = merge(bodyParts)
const eyes = merge(eyeParts)

/* ----------------------------------------------------------- normalise ---- */

const bounds = [
  [Infinity, -Infinity],
  [Infinity, -Infinity],
  [Infinity, -Infinity],
]
for (let i = 0; i < body.positions.length; i++) {
  const b = bounds[i % 3]
  b[0] = Math.min(b[0], body.positions[i])
  b[1] = Math.max(b[1], body.positions[i])
}
const scale = LENGTH / (bounds[2][1] - bounds[2][0])
const centreX = (bounds[0][0] + bounds[0][1]) / 2
const centreZ = (bounds[2][0] + bounds[2][1]) / 2
// Body axis: middle of the trunk, measured on the midline a third of the way back.
const axisBand = [Infinity, -Infinity]
for (let i = 0; i < body.positions.length; i += 3) {
  const z = (body.positions[i + 2] - centreZ) * scale
  const x = (body.positions[i] - centreX) * scale
  if (Math.abs(z - LENGTH * 0.12) < 0.4 && Math.abs(x) < 0.2) {
    axisBand[0] = Math.min(axisBand[0], body.positions[i + 1])
    axisBand[1] = Math.max(axisBand[1], body.positions[i + 1])
  }
}
const centreY = (axisBand[0] + axisBand[1]) / 2
for (const mesh of [body, eyes]) {
  for (let i = 0; i < mesh.positions.length; i += 3) {
    mesh.positions[i] = (mesh.positions[i] - centreX) * scale
    mesh.positions[i + 1] = (mesh.positions[i + 1] - centreY) * scale
    mesh.positions[i + 2] = (mesh.positions[i + 2] - centreZ) * scale
  }
}

/* ------------------------------------------------------------- topology ---- */

/** Maps every vertex to the first vertex sharing its position, so UV seams stay smooth. */
function weldMap(positions) {
  const seen = new Map()
  const map = new Uint32Array(positions.length / 3)
  for (let i = 0; i < map.length; i++) {
    const key = `${Math.round(positions[i * 3] * 2e4)},${Math.round(positions[i * 3 + 1] * 2e4)},${Math.round(positions[i * 3 + 2] * 2e4)}`
    if (!seen.has(key)) seen.set(key, i)
    map[i] = seen.get(key)
  }
  return map
}

function smoothNormals({ positions, indices }, weld) {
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

const weld = weldMap(body.positions)
const normals = smoothNormals(body, weld)

/** Concavity per vertex: positive in creases such as the throat pleats and the lip line. */
function concavity() {
  const count = body.positions.length / 3
  const total = new Float64Array(count)
  const weight = new Float64Array(count)
  const { positions: p, indices } = body
  for (let f = 0; f < indices.length; f += 3) {
    for (let e = 0; e < 3; e++) {
      const a = weld[indices[f + e]]
      const b = weld[indices[f + ((e + 1) % 3)]]
      for (const [i, j] of [[a, b], [b, a]]) {
        const dx = p[j * 3] - p[i * 3], dy = p[j * 3 + 1] - p[i * 3 + 1], dz = p[j * 3 + 2] - p[i * 3 + 2]
        const d = Math.hypot(dx, dy, dz) || 1e-6
        total[i] += (dx * normals[i * 3] + dy * normals[i * 3 + 1] + dz * normals[i * 3 + 2]) / d
        weight[i] += 1
      }
    }
  }
  let value = Float64Array.from(total, (t, i) => (weight[i] ? t / weight[i] : 0))
  // A few smoothing passes turn per-edge noise into readable creases.
  for (let pass = 0; pass < 3; pass++) {
    const next = Float64Array.from(value)
    const n = new Float64Array(count).fill(1)
    for (let f = 0; f < indices.length; f += 3) {
      for (let e = 0; e < 3; e++) {
        const a = weld[indices[f + e]], b = weld[indices[f + ((e + 1) % 3)]]
        next[a] += value[b]; n[a]++
        next[b] += value[a]; n[b]++
      }
    }
    value = next.map((v, i) => v / n[i])
  }
  return Float32Array.from({ length: count }, (_, i) => value[weld[i]])
}
const crease = concavity()

/* ---------------------------------------------------------------- paint ---- */

const fract = (x) => x - Math.floor(x)
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
const mix = (a, b, t) => a + (b - a) * t
function hash(x, y, z) {
  let a = fract(x * 0.1031), b = fract(y * 0.1031), c = fract(z * 0.1031)
  const d = a * (c + 31.32) + b * (b + 31.32) + c * (a + 31.32)
  a += d; b += d; c += d
  return fract((a + b) * c)
}
function noise(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z)
  let u = x - i, v = y - j, w = z - k
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w)
  return mix(
    mix(mix(hash(i, j, k), hash(i + 1, j, k), u), mix(hash(i, j + 1, k), hash(i + 1, j + 1, k), u), v),
    mix(mix(hash(i, j, k + 1), hash(i + 1, j, k + 1), u), mix(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), u), v),
    w,
  )
}
function fbm(x, y, z, octaves = 4) {
  let s = 0, a = 0.5
  for (let o = 0; o < octaves; o++) { s += a * noise(x, y, z); x = x * 2.03 + 1.7; y = y * 2.03 + 9.2; z = z * 2.03 + 4.1; a *= 0.5 }
  return s
}

/** Linear-space albedo of blue whale skin at a rest-pose point. */
function skin(x, y, z, nx, ny, nz, c) {
  const s = 0.5 - z / LENGTH
  const wx = fbm(x * 0.55, y * 0.55, z * 0.55) - 0.47
  const wy = fbm(x * 0.55 + 7.3, y * 0.55 + 7.3, z * 0.55 + 7.3) - 0.47
  const wz = fbm(x * 0.55 + 13.1, y * 0.55 + 13.1, z * 0.55 + 13.1) - 0.47
  const qx = x + wx * 1.5, qy = y + wy * 1.5, qz = z * 0.62 + wz * 1.5
  const broad = fbm(qx * 0.42, qy * 0.42, qz * 0.42)
  const mottle = smooth(0.47, 0.64, fbm(qx * 1.65, qy * 1.65, qz * 1.65, 5))
  const freckle = smooth(0.6, 0.76, noise(qx * 6.2, qy * 6.2, qz * 6.2)) * smooth(0.35, 0.62, fbm(qx * 0.9, qy * 0.9, qz * 0.9))
  const grain = noise(x * 23, y * 23, z * 23)
  const belly = smooth(0.15, -0.8, ny)
  const flank = smooth(0.34, 0.64, broad)
  const color = [mix(0.056, 0.108, flank), mix(0.102, 0.17, flank), mix(0.136, 0.208, flank)]
  const blend = (target, t) => { for (let k = 0; k < 3; k++) color[k] = mix(color[k], target[k], t) }
  blend([0.205, 0.27, 0.292], belly * 0.8)
  blend([0.19, 0.275, 0.318], mottle * smooth(0.05, 0.3, s) * (1 - 0.45 * belly) * 0.56)
  for (let k = 0; k < 3; k++) color[k] += [0.115, 0.145, 0.155][k] * freckle * 0.55
  const scarField = noise(x * 5 + wx * 4, y * 11 + wy * 4, z * 0.75 + wz * 4)
  blend([0.3, 0.36, 0.37], smooth(0.82, 0.9, scarField) * smooth(0.55, 0.7, noise(x * 0.5 + 21, y * 0.5 + 21, z * 0.5 + 21)) * 0.6)
  // Dark crown of the head, pale undersides of the flippers, dark underside of the flukes.
  const crown = (1 - smooth(0.12, 0.27, s)) * smooth(0.0, 0.8, ny)
  const flipper = smooth(1.9, 2.4, Math.abs(x)) * (s < 0.6 ? 1 : 0)
  const fluke = s > 0.93 ? smooth(0.93, 0.95, s) : 0
  const shade = (1 - 0.28 * crown) * (1 - fluke * (0.15 + 0.3 * smooth(0, -0.6, ny))) * (0.9 + 0.2 * grain)
  blend([0.34, 0.43, 0.45], flipper * smooth(0.25, -0.5, ny) * 0.85)
  const cavity = 1 - 0.62 * smooth(0.025, 0.16, c)
  const ridge = 1 + 0.16 * smooth(0.02, 0.12, -c)
  return color.map((v) => clamp(v * shade * cavity * ridge))
}

const toSrgb = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)

const albedoMap = new Float32Array(SIZE * SIZE * 3)
const normalMap = new Float32Array(SIZE * SIZE * 3)
const covered = new Uint8Array(SIZE * SIZE)

{
  const { positions: p, uvs, indices } = body
  for (let f = 0; f < indices.length; f += 3) {
    const v = [indices[f], indices[f + 1], indices[f + 2]]
    const xs = v.map((i) => uvs[i * 2] * SIZE - 0.5)
    const ys = v.map((i) => uvs[i * 2 + 1] * SIZE - 0.5)
    const area = (xs[1] - xs[0]) * (ys[2] - ys[0]) - (xs[2] - xs[0]) * (ys[1] - ys[0])
    if (Math.abs(area) < 1e-9) continue
    for (let y = Math.max(0, Math.floor(Math.min(...ys))); y <= Math.min(SIZE - 1, Math.ceil(Math.max(...ys))); y++) {
      for (let x = Math.max(0, Math.floor(Math.min(...xs))); x <= Math.min(SIZE - 1, Math.ceil(Math.max(...xs))); x++) {
        const w0 = ((xs[1] - x) * (ys[2] - y) - (xs[2] - x) * (ys[1] - y)) / area
        const w1 = ((xs[2] - x) * (ys[0] - y) - (xs[0] - x) * (ys[2] - y)) / area
        const w2 = 1 - w0 - w1
        // Slightly conservative, so that sub-texel triangles still leave their mark.
        if (w0 < -0.35 || w1 < -0.35 || w2 < -0.35) continue
        const t = y * SIZE + x
        const inside = w0 >= 0 && w1 >= 0 && w2 >= 0
        if (!inside && covered[t]) continue
        const at = (array, k) => w0 * array[v[0] * 3 + k] + w1 * array[v[1] * 3 + k] + w2 * array[v[2] * 3 + k]
        // The source UVs mirror left onto right, so both maps are stored for the +x flank;
        // the shader flips the normal back from the sign of the rest position.
        const px = at(p, 0)
        const n = [at(normals, 0) * (px < 0 ? -1 : 1), at(normals, 1), at(normals, 2)]
        const l = Math.hypot(...n) || 1
        const c = w0 * crease[v[0]] + w1 * crease[v[1]] + w2 * crease[v[2]]
        const color = skin(Math.abs(px), at(p, 1), at(p, 2), n[0] / l, n[1] / l, n[2] / l, c)
        for (let k = 0; k < 3; k++) {
          albedoMap[t * 3 + k] = toSrgb(color[k])
          normalMap[t * 3 + k] = (n[k] / l) * 0.5 + 0.5
        }
        covered[t] = inside ? 2 : 1
      }
    }
  }
}

/** Bleeds island borders outwards so mipmaps never pick up empty texels. */
function dilate(passes) {
  for (let pass = 0; pass < passes; pass++) {
    const grown = []
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const t = y * SIZE + x
        if (covered[t]) continue
        for (const o of [-1, 1, -SIZE, SIZE]) {
          const u = t + o
          if (u >= 0 && u < SIZE * SIZE && covered[u]) { grown.push([t, u]); break }
        }
      }
    }
    for (const [t, u] of grown) {
      covered[t] = 1
      for (let k = 0; k < 3; k++) { albedoMap[t * 3 + k] = albedoMap[u * 3 + k]; normalMap[t * 3 + k] = normalMap[u * 3 + k] }
    }
  }
}
dilate(16)

function writeImage(map, name, quality) {
  const bytes = Buffer.from(Uint8Array.from(map, (v) => Math.round(clamp(v) * 255)))
  const raw = join(out, `${name}.rgb`)
  writeFileSync(raw, bytes)
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${SIZE}x${SIZE}`, '-i', raw,
    '-pix_fmt', 'yuvj444p', '-q:v', String(quality), join(out, `${name}.jpg`)])
  rmSync(raw)
}
writeImage(albedoMap, 'albedo', 4)
writeImage(normalMap, 'normal', 2)

/* ----------------------------------------------------- levels of detail ---- */

await MeshoptSimplifier.ready

/** How strongly a vertex follows the flipper, and on which side. */
function flipperWeights(positions) {
  const result = new Float32Array((positions.length / 3) * 2)
  for (let i = 0; i < positions.length / 3; i++) {
    const [x, y, z] = [positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]]
    const s = 0.5 - z / LENGTH
    const inRange = s > 0.2 && s < 0.55 && y < 0.2
    result[i * 2] = inRange ? smooth(1.65, 2.7, Math.abs(x)) : 0
    result[i * 2 + 1] = Math.sign(x)
  }
  return result
}

/**
 * How much a vertex follows the lower jaw and the lifting rostrum when the mouth
 * opens. The source has a real mouth interior: forward of the corners the head
 * falls apart into exactly two pieces, which are the two jaws.
 */
function jawWeights(positions, indices) {
  const CORNER = 7.05
  const weld = weldMap(positions)
  const parent = Int32Array.from(weld)
  const root = (i) => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]]
    return i
  }
  const ahead = (i) => positions[i * 3 + 2] > CORNER
  for (let f = 0; f < indices.length; f += 3) {
    for (let e = 0; e < 3; e++) {
      const a = weld[indices[f + e]], b = weld[indices[f + ((e + 1) % 3)]]
      if (ahead(a) && ahead(b)) parent[root(a)] = root(b)
    }
  }
  const pieces = new Map()
  for (let i = 0; i < weld.length; i++) {
    if (!ahead(i)) continue
    const key = root(weld[i])
    const piece = pieces.get(key) ?? { key, count: 0, y: 0 }
    piece.count++
    piece.y += positions[i * 3 + 1]
    pieces.set(key, piece)
  }
  const jaws = [...pieces.values()].sort((a, b) => b.count - a.count).slice(0, 2)
  if (jaws.length < 2 || jaws[1].count < jaws[0].count * 0.2) throw new Error('the jaws did not separate')
  const [low, high] = jaws.sort((a, b) => a.y / a.count - b.y / b.count)
  const result = new Float32Array(weld.length * 2)
  for (let i = 0; i < weld.length; i++) {
    const y = positions[i * 3 + 1], z = positions[i * 3 + 2]
    if (ahead(i)) {
      const piece = root(weld[i])
      result[i * 2] = piece === low.key ? 1 : 0
      // Fades in ahead of the eyes, which stay still.
      result[i * 2 + 1] = piece === high.key ? smooth(7.2, 8.8, z) : 0
    } else {
      const band = 0.08 + 0.45 * (CORNER - z)
      result[i * 2] = smooth(4.8, CORNER, z) * (1 - smooth(-0.2 - band, -0.2 + band, y))
    }
  }
  return result
}

async function writeLevel(file, targetTriangles, withEyes, tolerance = 0.05, weights = [0.4, 0.4, 0.4, 0.8, 0.8]) {
  const attributes = new Float32Array((body.positions.length / 3) * 5)
  for (let i = 0; i < body.positions.length / 3; i++) {
    attributes.set(normals.subarray(i * 3, i * 3 + 3), i * 5)
    attributes.set(body.uvs.subarray(i * 2, i * 2 + 2), i * 5 + 3)
  }
  const [indices, error] = MeshoptSimplifier.simplifyWithAttributes(
    body.indices, body.positions, 3, attributes, 5, weights, null, targetTriangles * 3, tolerance,
  )
  // Keep only referenced vertices.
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
  const doc = new Document()
  const buffer = doc.createBuffer()
  const scene = doc.createScene()
  const add = (name, data, jaws) => {
    const accessor = (type, array) => doc.createAccessor().setBuffer(buffer).setType(type).setArray(array)
    const primitive = doc.createPrimitive()
      .setAttribute('POSITION', accessor('VEC3', data.positions))
      .setAttribute('NORMAL', accessor('VEC3', data.normals))
      .setAttribute('TEXCOORD_0', accessor('VEC2', data.uvs))
      .setAttribute('TEXCOORD_1', accessor('VEC2', flipperWeights(data.positions)))
      .setIndices(accessor('SCALAR', data.indices))
    if (jaws) primitive.setAttribute('TEXCOORD_2', accessor('VEC2', jaws))
    scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(primitive)))
  }
  const positions = pick(body.positions, 3)
  add('body', { positions, normals: pick(normals, 3), uvs: pick(body.uvs, 2), indices: compact }, jawWeights(positions, compact))
  if (withEyes) {
    add('eyes', { positions: eyes.positions, normals: smoothNormals(eyes, weldMap(eyes.positions)), uvs: eyes.uvs, indices: eyes.indices })
  }
  await new NodeIO().write(join(out, file), doc)
  console.log(file, compact.length / 3, 'triangles, error', error.toFixed(5))
}

await writeLevel('lod0.glb', 130000, true)
await writeLevel('lod1.glb', 36000, true)
await writeLevel('lod2.glb', 9000, false, 0.3, [0.05, 0.05, 0.05, 0.3, 0.3])
copyFileSync(join(source, 'license.txt'), join(out, 'license.txt'))
console.log('done')
