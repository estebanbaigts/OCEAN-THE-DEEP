import { useStrings } from '../i18n/ui'
import { AUTHOR } from './author'

export function Signature() {
  const t = useStrings()
  return (
    <p className="signature">
      {t.madeBy} {AUTHOR.name}
      {' · '}
      <a href={AUTHOR.url} target="_blank" rel="noreferrer">
        {AUTHOR.handle}
      </a>
    </p>
  )
}
