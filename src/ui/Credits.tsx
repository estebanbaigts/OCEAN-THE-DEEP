import { useStrings } from '../i18n/ui'

/** Attribution required by the CC BY-NC licence of the whale model, shown wherever the film is. */
export function Credits() {
  const t = useStrings()
  const link = (href: string, label: string) => (
    <a href={href} target="_blank" rel="noreferrer">
      {label}
    </a>
  )
  return (
    <p className="credits">
      {t.whaleCredit} {link('https://sketchfab.com/3d-models/model-93a-blue-whale-mesh-51a1e06a393b4817bf5cdbc484a4cddc', 'Model 93A')}
      {' · '}
      {link('https://sketchfab.com/DigitalLife3D', 'DigitalLife3D')}
      {' · '}
      {link('http://creativecommons.org/licenses/by-nc/4.0/', 'CC BY-NC 4.0')}
      {' · '}
      {t.modified}
    </p>
  )
}
