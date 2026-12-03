/**
 * Turns the downloaded "Model 102A - Juvenile Humpback Whale" (DigitalLife3D, CC BY-NC 4.0)
 * into the runtime assets in public/models/humpback-whale/:
 *
 *   - three levels of detail (positions, normals, UVs, flipper weights), baleen and eyes included
 *   - an object-space normal map: the 3.7 M triangle original plus its tangent-space relief
 *   - the original skin colour map, reduced to 2048 px
 *
 * Usage: node scripts/prepare-humpback.mjs <folder containing scene.gltf>
 */
// The blue whale script keeps its own copies of a few helpers, so that its assets cannot shift.
import { NodeIO } from '@gltf-transform/core'
import { copyFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { bakeSkin, readImage, simplify, smooth, smoothNormals, writeGlb, writeImage } from './lib/whale-mesh.mjs'

const source = process.argv[2]
if (!source) {
  console.error('Usage: node scripts/prepare-humpback.mjs <folder containing scene.gltf>')
  process.exit(1)
}
const out = fileURLToPath(new URL('../public/models/humpback-whale/', import.meta.url))
mkdirSync(out, { recursive: true })

/** Metres, snout to fluke tips: a staging choice for a juvenile, not a measurement of this animal. */
const LENGTH = 10
/** The source skin is brought down to the exposure of the sea around it (linear light). */
const EXPOSURE = 0.62

/* ---------------------------------------------------------------- read ---- */

const document = await new NodeIO().read(join(source, 'scene.gltf'))
const groups = { body: [], eyes: [], baleen: [] }
for (const node of document.getRoot().listNodes()) {
  for (const primitive of node.getMesh()?.listPrimitives() ?? []) {
    const group = /_(body|eyes|baleen)_/.exec(node.getName())?.[1]
    if (!group) throw new Error(`unexpected mesh ${node.getName()}`)
    for (const name of ['POSITION', 'NORMAL', 'TANGENT', 'TEXCOORD_0']) {
      if (!primitive.getAttribute(name)) throw new Error(`${node.getName()} has no ${name}`)
    }
    if (!primitive.getIndices()) throw new Error(`${node.getName()} has no indices`)
    groups[group].push({ primitive, m: node.getWorldMatrix() })
  }
}

/** One indexed mesh in world axes, vertices shared across the export's chunks of 65532. */
function merge(parts) {
  if (!parts.length) throw new Error('a part of the animal is missing')
  const seen = new Map()
  const positions = [], uvs = [], sourceNormals = [], tangents = [], indices = []
  const v = [], n = [], t = [], uv = []
  for (const { primitive, m } of parts) {
    const P = primitive.getAttribute('POSITION'), N = primitive.getAttribute('NORMAL')
    const T = primitive.getAttribute('TANGENT'), U = primitive.getAttribute('TEXCOORD_0')
    const turn = (a) => {
      const r = [0, 1, 2].map((k) => m[k] * a[0] + m[4 + k] * a[1] + m[8 + k] * a[2])
      const l = Math.hypot(...r) || 1
      return r.map((c) => c / l)
    }
    const remap = new Uint32Array(P.getCount())
    for (let i = 0; i < P.getCount(); i++) {
      P.getElement(i, v); N.getElement(i, n); T.getElement(i, t); U.getElement(i, uv)
      const p = [0, 1, 2].map((k) => m[k] * v[0] + m[4 + k] * v[1] + m[8 + k] * v[2] + m[12 + k])
      const key = `${p.map((c) => Math.round(c * 1e5))},${Math.round(uv[0] * 1e5)},${Math.round(uv[1] * 1e5)},${t[3]}`
      let j = seen.get(key)
      if (j === undefined) {
        j = positions.length / 3
        seen.set(key, j)
        positions.push(...p)
        uvs.push(uv[0], uv[1])
        sourceNormals.push(...turn(n))
        tangents.push(...turn(t), t[3])
      }
      remap[i] = j
    }
    const I = primitive.getIndices()
    for (let i = 0; i < I.getCount(); i++) indices.push(remap[I.getScalar(i)])
  }
  return {
    positions: Float32Array.from(positions), uvs: Float32Array.from(uvs), indices: Uint32Array.from(indices),
    sourceNormals: Float32Array.from(sourceNormals), tangents: Float32Array.from(tangents),
  }
}

const body = merge(groups.body)
const baleen = merge(groups.baleen)
const eyes = merge(groups.eyes)
const meshes = [body, baleen, eyes]

/* ----------------------------------------------------------- normalise ---- */

// The export is already upright, head towards +z and symmetric in x.
const bounds = [[Infinity, -Infinity], [Infinity, -Infinity], [Infinity, -Infinity]]
for (let i = 0; i < body.positions.length; i++) {
  const b = bounds[i % 3]
  b[0] = Math.min(b[0], body.positions[i])
  b[1] = Math.max(b[1], body.positions[i])
}
const scale = LENGTH / (bounds[2][1] - bounds[2][0])
const centre = [(bounds[0][0] + bounds[0][1]) / 2, 0, (bounds[2][0] + bounds[2][1]) / 2]
// Body axis: middle of the trunk, measured on the midline a little ahead of mid length.
const band = [Infinity, -Infinity]
for (let i = 0; i < body.positions.length; i += 3) {
  const z = (body.positions[i + 2] - centre[2]) * scale
  const x = (body.positions[i] - centre[0]) * scale
  if (Math.abs(z - LENGTH * 0.08) < LENGTH * 0.016 && Math.abs(x) < LENGTH * 0.008) {
    band[0] = Math.min(band[0], body.positions[i + 1])
    band[1] = Math.max(band[1], body.positions[i + 1])
  }
}
if (!(band[1] > band[0])) throw new Error('no trunk found on the midline')
centre[1] = (band[0] + band[1]) / 2
for (const mesh of meshes) {
  for (let i = 0; i < mesh.positions.length; i++) mesh.positions[i] = (mesh.positions[i] - centre[i % 3]) * scale
}

/* ------------------------------------------------------------ textures ---- */

const { albedoMap, normalMap } = bakeSkin([body, baleen], {
  colour: readImage(join(source, 'textures', 'juv-humpback-whale_baseColor.png')),
  relief: readImage(join(source, 'textures', 'juv-humpback-whale_normal.jpeg')),
  exposure: EXPOSURE,
})
writeImage(albedoMap, join(out, 'albedo.jpg'), 4)
writeImage(normalMap, join(out, 'normal.jpg'), 3)

/* ----------------------------------------------------- levels of detail ---- */

/**
 * How strongly a vertex follows the flipper, and on which side. The weight grows all the way to
 * the tip, so that the very long flippers of a humpback bend as they scull instead of hinging.
 */
function flipperWeights(positions) {
  const result = new Float32Array((positions.length / 3) * 2)
  for (let i = 0; i < positions.length / 3; i++) {
    const [x, y, z] = [positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]]
    const inRange = z > -0.1 && z < 2.6 && y < 0.1
    result[i * 2] = inRange ? 0.35 * smooth(0.95, 1.35, Math.abs(x)) + 0.65 * smooth(1.0, 3.9, Math.abs(x)) : 0
    result[i * 2 + 1] = Math.sign(x)
  }
  return result
}

/** Two meshes sharing the skin material, drawn as one. */
function join2(a, b) {
  const cat = (x, y) => { const r = new Float32Array(x.length + y.length); r.set(x); r.set(y, x.length); return r }
  const offset = a.positions.length / 3
  const indices = new Uint32Array(a.indices.length + b.indices.length)
  indices.set(a.indices)
  indices.set(b.indices.map((i) => i + offset), a.indices.length)
  return { positions: cat(a.positions, b.positions), normals: cat(a.normals, b.normals), uvs: cat(a.uvs, b.uvs), indices }
}

async function writeLevel(file, { triangles, baleenTriangles, tolerance = 0.05, weights = [0.4, 0.4, 0.4, 0.8, 0.8] }) {
  const skin = await simplify(body, triangles, tolerance, weights)
  // The mouth is closed: the farthest level can do without what it hides.
  const whole = baleenTriangles ? join2(skin, await simplify(baleen, baleenTriangles, 0.1, weights)) : skin
  const parts = [['body', whole]]
  if (baleenTriangles) parts.push(['eyes', { ...eyes, normals: smoothNormals(eyes) }])
  await writeGlb(join(out, file), parts.map(([name, data]) => [name, { ...data, flipper: flipperWeights(data.positions) }]))
  console.log(file, whole.indices.length / 3, 'triangles, skin error', skin.error.toFixed(5))
}

await writeLevel('lod0.glb', { triangles: 80000, baleenTriangles: 5000 })
await writeLevel('lod1.glb', { triangles: 26000, baleenTriangles: 1200 })
await writeLevel('lod2.glb', { triangles: 7000, baleenTriangles: 0, tolerance: 0.3, weights: [0.05, 0.05, 0.05, 0.3, 0.3] })
copyFileSync(join(source, 'license.txt'), join(out, 'license.txt'))

/* ------------------------------------------------------------ landmarks ---- */

// Printed for src/scene/whale/anatomy.ts: half width and height of the back along the body.
for (const s of [0.04, 0.1, 0.19, 0.28, 0.4, 0.52, 0.64, 0.76, 0.86, 0.93]) {
  const z = LENGTH * (0.5 - s)
  let width = 0, top = -9, bottom = 9
  for (let i = 0; i < body.positions.length; i += 3) {
    const [x, y] = [body.positions[i], body.positions[i + 1]]
    if (Math.abs(body.positions[i + 2] - z) > 0.05) continue
    if (Math.abs(x) < 0.08) { top = Math.max(top, y); bottom = Math.min(bottom, y) }
    // Flippers are not trunk.
    if (Math.abs(x) < 1.05) width = Math.max(width, Math.abs(x))
  }
  console.log('station', s, 'width', width.toFixed(2), 'top', top.toFixed(2), 'bottom', bottom.toFixed(2))
}
const extent = (name, test) => {
  const b = [[9, -9], [9, -9], [9, -9]]
  for (let i = 0; i < body.positions.length; i += 3) {
    const p = body.positions.subarray(i, i + 3)
    if (!test(p)) continue
    for (let k = 0; k < 3; k++) { b[k][0] = Math.min(b[k][0], p[k]); b[k][1] = Math.max(b[k][1], p[k]) }
  }
  console.log(name, b.map((r) => r.map((c) => c.toFixed(2)).join('..')).join('  '))
}
extent('all', () => true)
extent('flipper', (p) => p[0] > 1.3 && p[2] > -1)
extent('flipper root', (p) => p[0] > 0.95 && p[0] < 1.15 && p[2] > -0.1 && p[2] < 2.6 && p[1] < 0.1)
extent('flukes', (p) => p[2] < -4.2)
extent('dorsal', (p) => Math.abs(p[0]) < 0.1 && p[2] > -2.6 && p[2] < -0.6 && p[1] > 0.5)
for (const z of [-1, -1.2, -1.4, -1.6, -1.8]) extent(`back at ${z}`, (p) => Math.abs(p[0]) < 0.06 && Math.abs(p[2] - z) < 0.04 && p[1] > 0)
for (const z of [3.0, 3.2, 3.4, 3.6]) extent(`crown at ${z}`, (p) => Math.abs(p[0]) < 0.2 && Math.abs(p[2] - z) < 0.05 && p[1] > 0)
const e = [[9, -9], [9, -9], [9, -9]]
for (let i = 0; i < eyes.positions.length; i += 3) if (eyes.positions[i] > 0) for (let k = 0; k < 3; k++) { e[k][0] = Math.min(e[k][0], eyes.positions[i + k]); e[k][1] = Math.max(e[k][1], eyes.positions[i + k]) }
console.log('eye', e.map((r) => r.map((c) => c.toFixed(2)).join('..')).join('  '))
console.log('done')
