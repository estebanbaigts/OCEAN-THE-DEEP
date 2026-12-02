import { BufferAttribute, BufferGeometry, Vector3 } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { BODY_LENGTH, EYE, MOUTH_END, clamp01, crossSection, mouthHeight, skinPoint, smoothstep } from './anatomy'

export const PART = { body: 0, flipper: 1, fluke: 2, dorsal: 3 } as const

const FAR = 10

/** Builds an indexed grid surface and tags it with the attributes the whale shader expects. */
function gridGeometry(
  columns: number,
  rows: number,
  sample: (u: number, v: number) => { p: Vector3; s: number; around: number },
  part: number,
  pivot: Vector3 = new Vector3(),
  side = 0,
): BufferGeometry {
  const count = (columns + 1) * (rows + 1)
  const position = new Float32Array(count * 3)
  const body = new Float32Array(count * 2)
  const detail = new Float32Array(count * 2)
  const partData = new Float32Array(count * 2)
  const pivotData = new Float32Array(count * 3)
  const index: number[] = []

  let k = 0
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= columns; i++, k++) {
      const { p, s, around } = sample(i / columns, j / rows)
      position.set([p.x, p.y, p.z], k * 3)
      body.set([s, around], k * 2)
      const isBody = part === PART.body
      // Signed height above the lip line, kept continuous past the corner of the mouth.
      const lip = isBody ? p.y - mouthHeight(Math.min(s, MOUTH_END)) : FAR
      const eye = isBody ? Math.hypot((s - EYE.s) * BODY_LENGTH, p.y - EYE.y) : FAR
      detail.set([lip, eye], k * 2)
      partData.set([part, side], k * 2)
      pivotData.set([pivot.x, pivot.y, pivot.z], k * 3)
    }
  }
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      const a = j * (columns + 1) + i
      const b = a + 1
      const c = a + columns + 1
      const d = c + 1
      index.push(a, c, b, b, c, d)
    }
  }

  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(position, 3))
  geometry.setAttribute('aBody', new BufferAttribute(body, 2))
  geometry.setAttribute('aDetail', new BufferAttribute(detail, 2))
  geometry.setAttribute('aPart', new BufferAttribute(partData, 2))
  geometry.setAttribute('aPivot', new BufferAttribute(pivotData, 3))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  weldSeam(geometry, columns, rows)
  orientOutwards(geometry)
  return geometry
}

/** Averages normals across the u = 0 / u = 1 seam of a closed grid. */
function weldSeam(geometry: BufferGeometry, columns: number, rows: number) {
  const normal = geometry.getAttribute('normal') as BufferAttribute
  const a = new Vector3()
  const b = new Vector3()
  for (let j = 0; j <= rows; j++) {
    const first = j * (columns + 1)
    const last = first + columns
    a.fromBufferAttribute(normal, first)
    b.fromBufferAttribute(normal, last)
    a.add(b).normalize()
    normal.setXYZ(first, a.x, a.y, a.z)
    normal.setXYZ(last, a.x, a.y, a.z)
  }
}

/** Flips winding and normals if a closed surface turned out inside out (signed volume < 0). */
function orientOutwards(geometry: BufferGeometry) {
  const position = geometry.getAttribute('position') as BufferAttribute
  const index = geometry.getIndex()!
  const a = new Vector3()
  const b = new Vector3()
  const c = new Vector3()
  const centre = new Vector3()
  geometry.computeBoundingBox()
  geometry.boundingBox!.getCenter(centre)
  let volume = 0
  for (let i = 0; i < index.count; i += 3) {
    a.fromBufferAttribute(position, index.getX(i)).sub(centre)
    b.fromBufferAttribute(position, index.getX(i + 1)).sub(centre)
    c.fromBufferAttribute(position, index.getX(i + 2)).sub(centre)
    volume += a.dot(b.cross(c))
  }
  if (volume >= 0) return
  for (let i = 0; i < index.count; i += 3) {
    const second = index.getX(i + 1)
    index.setX(i + 1, index.getX(i + 2))
    index.setX(i + 2, second)
  }
  const normal = geometry.getAttribute('normal') as BufferAttribute
  for (let i = 0; i < normal.count; i++) normal.setXYZ(i, -normal.getX(i), -normal.getY(i), -normal.getZ(i))
}

function bodyGeometry(along: number, around: number) {
  return gridGeometry(
    around,
    along,
    (u, v) => {
      // Denser sampling at both extremities, where curvature is highest.
      const eased = v * 0.7 + 0.3 * (v * v * (3 - 2 * v))
      const s = clamp01(eased)
      const theta = u * Math.PI * 2
      const [x, y, z] = skinPoint(s, theta)
      return { p: new Vector3(x, y, z), s, around: u }
    },
    PART.body,
  )
}

interface FoilSection {
  leading: Vector3
  trailing: Vector3
  thickness: number
}

/** Lofts an airfoil cross section along a span: used for flippers, flukes and the dorsal fin. */
function foilGeometry(
  columns: number,
  rows: number,
  normal: Vector3,
  section: (v: number) => FoilSection,
  part: number,
  pivot: Vector3,
  side: number,
) {
  return gridGeometry(
    columns,
    rows,
    (u, v) => {
      const { leading, trailing, thickness } = section(v)
      const angle = u * Math.PI * 2
      const chord = (1 - Math.cos(angle)) / 2
      const airfoil = Math.sin(angle) * (1 - 0.55 * chord) * 0.75
      const p = leading.clone().lerp(trailing, chord).addScaledVector(normal, airfoil * thickness)
      return { p, s: clamp01(0.5 - p.z / BODY_LENGTH), around: u }
    },
    part,
    pivot,
    side,
  )
}

/** Long, slender, pointed pectoral flipper, roughly one seventh of body length. */
function flipperGeometry(side: 1 | -1) {
  const s = 0.305
  const [x, y, z] = skinPoint(s, side * 1.98)
  const root = new Vector3(x * 0.9, y * 0.93, z)
  const span = BODY_LENGTH * 0.128
  const axis = new Vector3(side * 0.7, -0.46, -0.55).normalize()
  const chordDirection = new Vector3(0, 0, -1).addScaledVector(axis, axis.z).normalize()
  const normal = new Vector3().crossVectors(axis, chordDirection).normalize().multiplyScalar(side)
  return foilGeometry(
    72,
    64,
    normal,
    (v) => {
      const chord = 1.18 * (1 - v ** 2.1) ** 0.85 * (0.72 + 0.28 * smoothstep(0, 0.28, v)) + 0.006
      const sweep = 0.95 * v ** 2.3
      const centre = root.clone().addScaledVector(axis, v * span).addScaledVector(chordDirection, sweep)
      return {
        leading: centre.clone().addScaledVector(chordDirection, -chord * 0.42),
        trailing: centre.clone().addScaledVector(chordDirection, chord * 0.58),
        thickness: 0.15 * (1 - v) ** 0.7 + 0.004,
      }
    },
    PART.flipper,
    root,
    side,
  )
}

/** Broad triangular flukes with a shallow median notch; span close to a quarter of body length. */
function flukeGeometry() {
  const tail = -BODY_LENGTH / 2
  const halfSpan = BODY_LENGTH * 0.122
  return foilGeometry(
    80,
    160,
    new Vector3(0, 1, 0),
    (t) => {
      const v = t * 2 - 1
      const a = Math.abs(v)
      const leading = tail + 1.75 - 2.9 * a ** 1.4
      const trailing =
        tail - 0.52 - 0.63 * a - 0.36 * Math.sin(Math.PI * a) + 0.34 * Math.exp(-((v / 0.07) ** 2))
      const x = v * halfSpan
      const droop = -0.12 * a * a
      return {
        leading: new Vector3(x, droop, Math.max(leading, trailing + 0.004)),
        trailing: new Vector3(x, droop, trailing),
        thickness: 0.24 * Math.max(0, 1 - a) ** 0.9 + 0.003,
      }
    },
    PART.fluke,
    new Vector3(0, 0, tail + 1.3),
    0,
  )
}

/** The blue whale's dorsal fin is tiny and set far back on the body. */
function dorsalGeometry() {
  const s = 0.765
  const baseY = crossSection(s).top * 0.9
  const z = BODY_LENGTH * (0.5 - s)
  return foilGeometry(
    40,
    24,
    new Vector3(1, 0, 0),
    (v) => {
      const y = baseY + v * 0.46
      return {
        leading: new Vector3(0, y, z + 0.62 - 1.1 * v ** 0.8),
        trailing: new Vector3(0, y, z - 0.46 - 0.16 * Math.sin(v * Math.PI * 0.5) + 0.2 * Math.sin(v * Math.PI)),
        thickness: 0.085 * (1 - v) + 0.003,
      }
    },
    PART.dorsal,
    new Vector3(0, baseY, z),
    0,
  )
}

export function createBlueWhaleGeometry(along: number, around: number): BufferGeometry {
  const parts = [bodyGeometry(along, around), flipperGeometry(1), flipperGeometry(-1), flukeGeometry(), dorsalGeometry()]
  const merged = mergeGeometries(parts)
  parts.forEach((part) => part.dispose())
  if (!merged) throw new Error('Unable to merge the whale geometry')
  merged.computeBoundingSphere()
  // The vertex shader moves the tail well outside the rest pose.
  merged.boundingSphere!.radius *= 1.2
  return merged
}
