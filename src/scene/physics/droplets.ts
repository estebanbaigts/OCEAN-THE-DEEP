import { seeded } from '../../core/random'

export const GRAVITY = 9.81

/**
 * Ballistic water: every droplet is launched with the velocity of the skin that
 * threw it, then falls under gravity and air drag until it meets the sea again.
 */
export class Droplets {
  readonly position: Float32Array
  readonly velocity: Float32Array
  /** size, opacity */
  readonly look: Float32Array
  private readonly life: Float32Array
  private readonly floor: Float32Array
  private readonly drag: Float32Array
  private next = 0
  alive = 0
  readonly random = seeded(4242)

  constructor(readonly capacity: number) {
    this.position = new Float32Array(capacity * 3)
    this.velocity = new Float32Array(capacity * 3)
    this.look = new Float32Array(capacity * 2)
    this.life = new Float32Array(capacity)
    this.floor = new Float32Array(capacity)
    this.drag = new Float32Array(capacity)
  }

  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, seaLevel: number) {
    const i = this.next
    this.next = (this.next + 1) % this.capacity
    this.position.set([x, y, z], i * 3)
    this.velocity.set([vx, vy, vz], i * 3)
    this.look.set([size, 0], i * 2)
    // Fine spray is slowed by the air much more than heavy drops.
    this.drag[i] = 0.08 + 0.1 / (size + 0.06)
    this.floor[i] = seaLevel - 0.15
    this.life[i] = 4.5
  }

  step(delta: number) {
    this.alive = 0
    for (let i = 0; i < this.capacity; i++) {
      if (this.life[i] <= 0) continue
      this.life[i] -= delta
      const k = Math.exp(-this.drag[i] * delta)
      const v = i * 3
      this.velocity[v] *= k
      this.velocity[v + 1] = this.velocity[v + 1] * k - GRAVITY * delta
      this.velocity[v + 2] *= k
      this.position[v] += this.velocity[v] * delta
      this.position[v + 1] += this.velocity[v + 1] * delta
      this.position[v + 2] += this.velocity[v + 2] * delta
      if (this.velocity[v + 1] < 0 && this.position[v + 1] < this.floor[i]) this.life[i] = 0
      const age = 4.5 - this.life[i]
      this.look[i * 2 + 1] = this.life[i] <= 0 ? 0 : Math.min(1, age * 14) * Math.min(1, this.life[i])
      if (this.life[i] > 0) this.alive++
    }
  }
}
