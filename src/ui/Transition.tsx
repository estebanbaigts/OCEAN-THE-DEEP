import gsap from 'gsap'
import { useEffect, useRef } from 'react'
import { useExperience } from '../core/store'
import { useStrings } from '../i18n/ui'
import { environment } from '../scene/environments/registry'
import { ZONES } from '../scene/environments/zones'

/**
 * The journey between two zones: a veil of water closes, takes the colour of the
 * destination while the depth is counted, and lifts once the new scene is drawn.
 */
export function Transition() {
  const to = useExperience((s) => s.pendingZone)
  const language = useExperience((s) => s.language)
  const t = useStrings()
  const veil = useRef<HTMLDivElement>(null)
  const meter = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    if (!to) return
    const from = useExperience.getState()
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const metres = { value: Math.max(0, from.depth) }
    const count = () => void (meter.current!.textContent = metres.value.toFixed(0))
    count()
    let unsubscribe = () => {}
    let lift: gsap.core.Tween | undefined
    const reveal = () => {
      unsubscribe()
      lift = gsap.to(veil.current, {
        autoAlpha: 0,
        duration: calm ? 0.25 : 1.6,
        ease: 'power1.inOut',
        onComplete: () => {
          useExperience.getState().endTravel()
          useExperience.getState().setCaption(ZONES[to].lines[0])
        },
      })
    }
    const journey = gsap
      .timeline({
        onComplete: () => {
          if (useExperience.getState().readyZone === to) reveal()
          else unsubscribe = useExperience.subscribe((s) => void (s.readyZone === to && reveal()))
        },
      })
      .fromTo(veil.current, { autoAlpha: 0, backgroundColor: ZONES[from.zone].veil }, { autoAlpha: 1, duration: calm ? 0.25 : 1.2, ease: 'power1.inOut' })
      .call(() => {
        // The animal under the pointer is about to leave.
        document.body.style.cursor = ''
        useExperience.getState().arrive()
      })
      .to(veil.current, { backgroundColor: ZONES[to].veil, duration: calm ? 0.01 : 2.4, ease: 'sine.inOut' })
      .to(metres, { value: ZONES[to].depth, duration: calm ? 0.01 : 2.4, ease: 'power1.inOut', onUpdate: count }, '<')
    return () => {
      journey.kill()
      lift?.kill()
      unsubscribe()
    }
  }, [to])

  return (
    <div className="travel" ref={veil} role="status">
      {to && (
        <>
          <p className="travel-name">{environment(to).name[language]}</p>
          <p className="travel-depth" aria-hidden="true">
            {t.depth} <span className="numeric" ref={meter} /> <span className="unit">m</span>
          </p>
        </>
      )}
    </div>
  )
}
