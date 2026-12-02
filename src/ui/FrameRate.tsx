import { useEffect, useState } from 'react'

/** Frames per second, for tuning on real devices (`?fps` on the dev server). */
export function FrameRate() {
  const [fps, setFps] = useState(0)
  useEffect(() => {
    let frames = 0
    let since = performance.now()
    let handle = 0
    const tick = (now: number) => {
      frames++
      if (now - since >= 1000) {
        setFps(Math.round((frames * 1000) / (now - since)))
        frames = 0
        since = now
      }
      handle = requestAnimationFrame(tick)
    }
    handle = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(handle)
  }, [])
  return <output className="frame-rate">{fps} fps</output>
}
