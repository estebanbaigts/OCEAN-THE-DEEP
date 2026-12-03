import { useExperience } from '../core/store'
import { useStrings } from '../i18n/ui'
import { ZONES } from '../scene/environments/zones'
import { MODELS } from '../scene/whale/anatomy'

/** Attribution required by the licences of the whale models, shown wherever they are (all of them at the gate); in the Abyss, also the source of its narration on light. */
export function Credits({ all = false }: { all?: boolean }) {
  const t = useStrings()
  const zone = useExperience((s) => s.zone)
  const link = ([label, href]: [string, string]) => (
    <a href={href} target="_blank" rel="noreferrer">
      {label}
    </a>
  )
  return (
    <p className="credits">
      {(all ? MODELS : [ZONES[zone].model]).map(({ title, url, author, licence }) => (
        <span key={title}>
          {t.whaleCredit} {link([title, url])}
          {' · '}
          {link(author)}
          {' · '}
          {link(licence)}
          {' · '}
          {t.modified}
        </span>
      ))}
      {!all && zone === 'abyss' && (
        <span>
          {t.sources} {link(['NOAA Ocean Exploration', 'https://oceanexplorer.noaa.gov/facts/bioluminescence.html'])}
          {' · '}
          {t.syntheticClicks}
        </span>
      )}
    </p>
  )
}
