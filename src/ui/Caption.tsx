import gsap from 'gsap'
import { useEffect, useRef, useState } from 'react'
import { useExperience } from '../core/store'

const HOLD_MS = 8500

/** A single line of narration, revealed word by word and withdrawn on its own. */
export function Caption() {
  const caption = useExperience((s) => s.caption)
  // A fresh object per request, so the same line can be revealed again.
  const [shown, setShown] = useState({ text: '', take: 0 })
  const element = useRef<HTMLParagraphElement>(null)

  useEffect(() => {
    if (!element.current) return
    if (!caption) {
      const fade = gsap.to(element.current, { opacity: 0, duration: 1.2 })
      return () => void fade.kill()
    }
    setShown((previous) => ({ text: caption, take: previous.take + 1 }))
    const timer = window.setTimeout(() => useExperience.getState().setCaption(null), HOLD_MS)
    return () => window.clearTimeout(timer)
  }, [caption])

  useEffect(() => {
    const node = element.current
    if (!node || !shown.text) return
    const timeline = gsap
      .timeline()
      .set(node, { opacity: 1 })
      .fromTo(
        node.children,
        { opacity: 0, y: 10, filter: 'blur(6px)' },
        { opacity: 1, y: 0, filter: 'blur(0px)', duration: 1.4, stagger: 0.09, ease: 'power2.out' },
      )
    return () => void timeline.kill()
  }, [shown])

  return (
    <p className="caption" ref={element} aria-live="polite">
      {shown.text.split(' ').map((word, i) => (
        <span key={`${shown.take}-${i}`}>{word}&nbsp;</span>
      ))}
    </p>
  )
}
