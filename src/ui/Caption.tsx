import gsap from 'gsap'
import { useEffect, useRef, useState } from 'react'
import { audio } from '../audio/AudioEngine'
import { useExperience } from '../core/store'
import { LINES, type LineId } from '../narrative/script'

const HOLD_MS = 8500

/** A single line of narration, revealed word by word, spoken when a recording exists. */
export function Caption() {
  const caption = useExperience((s) => s.caption)
  const language = useExperience((s) => s.language)
  // A fresh object per request, so the same line can be revealed again.
  const [shown, setShown] = useState<{ line: LineId | null; take: number }>({ line: null, take: 0 })
  const element = useRef<HTMLParagraphElement>(null)

  useEffect(() => {
    if (!element.current) return
    if (!caption) {
      audio.hush()
      const fade = gsap.to(element.current, { opacity: 0, duration: 1.2 })
      return () => void fade.kill()
    }
    setShown((previous) => ({ line: caption, take: previous.take + 1 }))
    let alive = true
    const asked = performance.now()
    let timer = window.setTimeout(() => useExperience.getState().setCaption(null), HOLD_MS)
    void audio.speak(language, caption).then((seconds) => {
      // A recording keeps its subtitle on screen until it is finished, however long it took to load.
      if (!alive || seconds === 0) return
      window.clearTimeout(timer)
      const hold = Math.max(HOLD_MS - (performance.now() - asked), seconds * 1000 + 1200)
      timer = window.setTimeout(() => useExperience.getState().setCaption(null), hold)
    })
    return () => {
      alive = false
      window.clearTimeout(timer)
    }
  }, [caption, language])

  useEffect(() => {
    const node = element.current
    if (!node || !shown.line) return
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

  const words = shown.line ? LINES[shown.line][language].split(' ') : []
  return (
    <p className="caption" ref={element} aria-live="polite" lang={language}>
      {words.map((word, i) => (
        <span key={`${shown.take}-${language}-${i}`}>{word}&nbsp;</span>
      ))}
    </p>
  )
}
