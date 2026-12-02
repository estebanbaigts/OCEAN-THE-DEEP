export interface GovernorDecision {
  scale: number
  /** True when resolution alone cannot keep the film fluid. */
  demote: boolean
}

export const MIN_SCALE = 0.55

/**
 * Keeps the frame rate fluid by trading internal resolution, and asks for a
 * lighter quality tier when even the smallest resolution stays under 45 fps.
 */
export class FrameGovernor {
  private frames = 0
  private elapsed = 0
  private struggling = 0
  private settle = 3
  scale = 1

  sample(delta: number): GovernorDecision | null {
    // Stalls such as a hidden tab or a shader compilation say nothing about speed.
    if (delta > 0.25) return null
    if (this.settle > 0) {
      this.settle -= delta
      return null
    }
    this.frames++
    this.elapsed += delta
    if (this.elapsed < 1.2) return null
    const fps = this.frames / this.elapsed
    this.frames = 0
    this.elapsed = 0
    const previous = this.scale
    if (fps < 45) this.scale = Math.max(MIN_SCALE, this.scale - 0.12)
    else if (fps < 53) this.scale = Math.max(MIN_SCALE, this.scale - 0.06)
    else if (fps > 58) this.scale = Math.min(1, this.scale + 0.04)
    this.struggling = fps < 45 && previous <= MIN_SCALE ? this.struggling + 1 : 0
    const demote = this.struggling >= 2
    if (demote) {
      this.struggling = 0
      this.scale = 0.85
      this.settle = 3
    }
    return { scale: this.scale, demote }
  }
}
