import { Matrix4, Vector3 } from 'three'
import { CLOSED, LEAD } from './feeding'
import { createWhalePose } from './motion'
import { memberPose, POD } from './pod'

/** Centre of the open mouth in the whale's own frame. */
export const MOUTH = new Vector3(0, -2.6, 9.5)
/** Moment of the widest gape, where the krill patch is centred. */
const WIDEST = 1.6

export interface Lunge {
  /** World frame of the patch: origin at the mouth at its widest, z along its travel. */
  matrix: Matrix4
  origin: Vector3
  forward: Vector3
  /** Distance along `forward` of the mouth as it opens and as it closes. */
  start: number
  end: number
}

export const createLunge = (): Lunge => ({ matrix: new Matrix4(), origin: new Vector3(), forward: new Vector3(), start: 0, end: 0 })

const pose = createWhalePose()
const side = new Vector3()
const up = new Vector3()
const point = new Vector3()

function mouthAt(u: number, request: number, out: Vector3) {
  const index = POD.findIndex((m) => m.feeds)
  // The surfacing request only concerns another animal.
  memberPose(index, request + LEAD + u, null, pose, request)
  return out.copy(MOUTH).multiplyScalar(POD[index].scale).applyQuaternion(pose.quaternion).add(pose.position)
}

/** Where the mouth will pass: known in advance, so the krill can be waiting there. */
export function planLunge(request: number, out: Lunge): Lunge {
  mouthAt(WIDEST + 0.2, request, out.forward).sub(mouthAt(WIDEST - 0.2, request, point)).normalize()
  mouthAt(WIDEST, request, out.origin)
  up.set(0, 1, 0).applyQuaternion(pose.quaternion)
  side.crossVectors(up, out.forward).normalize()
  up.crossVectors(out.forward, side)
  out.matrix.makeBasis(side, up, out.forward).setPosition(out.origin)
  out.start = mouthAt(0, request, point).sub(out.origin).dot(out.forward)
  out.end = mouthAt(CLOSED, request, point).sub(out.origin).dot(out.forward)
  return out
}
