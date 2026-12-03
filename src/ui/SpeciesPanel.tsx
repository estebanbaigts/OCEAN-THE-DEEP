import gsap from 'gsap'
import { useEffect, useRef } from 'react'
import { useExperience } from '../core/store'
import { useStrings } from '../i18n/ui'
import { ZONES } from '../scene/environments/zones'
import { memberIndex } from '../scene/whale/pod'

export function SpeciesPanel() {
  const open = useExperience((s) => s.speciesOpen)
  const { members, species, note } = ZONES[useExperience((s) => s.zone)]
  const member = members[memberIndex(useExperience((s) => s.focusId), members)]
  const panel = useRef<HTMLElement>(null)
  const language = useExperience((s) => s.language)
  const t = useStrings()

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
  const sources = [...new Map(species.facts.map((f) => [f.source.url, f.source])).values()]

  return (
    <aside className="species" ref={panel} aria-label={`${t.about} ${species.commonName[language]}`}>
      <button className="close" onClick={() => useExperience.getState().setSpeciesOpen(false)} aria-label={t.close}>
        ×
      </button>
      <h3 data-reveal>{species.commonName[language]}</h3>
      <p className="latin" data-reveal>
        {species.scientificName} · {member.name[language]}
      </p>
      {note && (
        <p className="model-note" data-reveal>
          {note[language]}
        </p>
      )}
      <dl>
        {species.facts.map((fact) => (
          <div key={fact.label.en} data-reveal>
            <dt>{fact.label[language]}</dt>
            <dd>
              {fact.value[language]}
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
