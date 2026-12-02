import gsap from 'gsap'
import { useEffect, useRef } from 'react'
import { useExperience } from '../core/store'
import { BLUE_WHALE } from '../data/species'

export function SpeciesPanel() {
  const open = useExperience((s) => s.speciesOpen)
  const panel = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!open || !panel.current) return
    const tween = gsap.fromTo(
      panel.current.querySelectorAll('[data-reveal]'),
      { opacity: 0, x: 16 },
      { opacity: 1, x: 0, duration: 0.9, stagger: 0.06, ease: 'power3.out' },
    )
    return () => void tween.kill()
  }, [open])

  if (!open) return null
  const sources = [...new Map(BLUE_WHALE.facts.map((f) => [f.source.url, f.source])).values()]

  return (
    <aside className="species" ref={panel} aria-label={`About the ${BLUE_WHALE.commonName}`}>
      <button className="close" onClick={() => useExperience.getState().setSpeciesOpen(false)} aria-label="Close">
        ×
      </button>
      <h3 data-reveal>{BLUE_WHALE.commonName}</h3>
      <p className="latin" data-reveal>
        {BLUE_WHALE.scientificName}
      </p>
      <dl>
        {BLUE_WHALE.facts.map((fact) => (
          <div key={fact.label} data-reveal>
            <dt>{fact.label}</dt>
            <dd>
              {fact.value}
              <sup>{sources.findIndex((s) => s.url === fact.source.url) + 1}</sup>
            </dd>
          </div>
        ))}
      </dl>
      <ol className="sources" data-reveal>
        {sources.map((source) => (
          <li key={source.url}>
            <a href={source.url} target="_blank" rel="noreferrer">
              {source.label}
            </a>
          </li>
        ))}
      </ol>
    </aside>
  )
}
