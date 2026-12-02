import gsap from 'gsap'
import { useEffect, useRef } from 'react'

/** A brief wash of foam that hides the instant the lens crosses the waterline. */
export function Splash() {
  const element = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const crossing = () => {
      if (!element.current) return
      gsap.killTweensOf(element.current)
      gsap.fromTo(element.current, { opacity: 0.9 }, { opacity: 0, duration: 1.4, ease: 'power2.out' })
    }
    document.addEventListener('ocean:crossing', crossing)
    return () => document.removeEventListener('ocean:crossing', crossing)
  }, [])
  return <div className="splash" ref={element} aria-hidden="true" />
}
