import { useExperience } from '../core/store'
import { LANGUAGES } from '../i18n/languages'

export function LanguageSwitch() {
  const language = useExperience((s) => s.language)
  return (
    <div className="languages" role="group" aria-label="Language / Langue">
      {LANGUAGES.map((id) => (
        <button key={id} aria-pressed={id === language} onClick={() => useExperience.getState().setLanguage(id)}>
          {id.toUpperCase()}
        </button>
      ))}
    </div>
  )
}
