import { useExperience, type CameraMode } from '../core/store'
import type { QualityTier } from '../core/quality'
import { memberIndex, POD } from '../scene/whale/pod'
import { BLUE_WHALE } from '../data/species'
import { useStrings, type UiStrings } from '../i18n/ui'
import { Credits } from './Credits'
import { LanguageSwitch } from './LanguageSwitch'
import { ACTIVE_ENVIRONMENT, ENVIRONMENTS } from '../scene/environments/registry'
import { toggleFullscreen } from './useShortcuts'

const MODES = [
  { id: 'cinematic', hint: 'hintCinematic' },
  { id: 'follow', hint: 'hintFollow' },
  { id: 'observe', hint: 'hintObserve' },
  { id: 'free', label: 'explore', hint: 'hintExplore' },
] as const satisfies readonly { id: CameraMode; label?: keyof UiStrings; hint: keyof UiStrings }[]

const QUALITIES: QualityTier[] = ['low', 'medium', 'high']

function SoundIcon({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.3">
      <path d="M4 9.5h3.5L12 6v12l-4.500-3.500H4z" />
      {on ? <path d="M15.500 9c1.600 1.800 1.600 4.200 0 6M18 7c2.800 2.900 2.800 7.100 0 10" /> : <path d="M15.500 9.500l5 5m0-5l-5 5" />}
    </svg>
  )
}

export function Hud() {
  const mode = useExperience((s) => s.cameraMode)
  const depth = useExperience((s) => s.depth)
  const soundOn = useExperience((s) => s.soundOn)
  const quality = useExperience((s) => s.quality)
  const focusId = useExperience((s) => s.focusId)
  const language = useExperience((s) => s.language)
  const weather = useExperience((s) => s.weather)
  const t = useStrings()
  const { setCameraMode, follow, toggleSound, toggleWeather, toggleUi, chooseQuality } = useExperience.getState()
  const nextId = POD[(memberIndex(focusId) + 1) % POD.length].id
  const above = mode === 'surface'
  const hint = t[MODES.find((m) => m.id === mode)?.hint ?? 'hintSurface']

  return (
    <div className="hud">
      <header className="top">
        <span className="logo">OCEAN</span>
        <nav aria-label={t.environments}>
          {ENVIRONMENTS.map((e) => (
            <button key={e.id} className="nav-item" disabled={!e.Scene} aria-current={e === ACTIVE_ENVIRONMENT || undefined} title={e.Scene ? e.name[language] : `${e.name[language]} (${t.comingLater})`}>
              {e.name[language]}
            </button>
          ))}
        </nav>
        <div className="tools">
          <button className="icon" onClick={toggleSound} aria-pressed={soundOn} aria-label={soundOn ? t.muteSound : t.enableSound}>
            <SoundIcon on={soundOn} />
          </button>
          <button className="weather" onClick={toggleWeather} title={t.weather}>
            {weather === 'sunny' ? `☀ ${t.sunny}` : `☁ ${t.overcast}`}
          </button>
          <LanguageSwitch />
          <button className="text-tool" onClick={toggleFullscreen} title={`${t.fullScreen} (F)`}>
            {t.fullScreen}
          </button>
          <button className="text-tool" onClick={toggleUi} title={`${t.hideUi} (H)`}>
            {t.hideUi}
          </button>
        </div>
      </header>

      <footer className="bottom">
        <Credits />
        <dl className="readout">
          <div>
            <dt>{t.environment}</dt>
            <dd>{(above ? ENVIRONMENTS[0] : ACTIVE_ENVIRONMENT).name[language]}</dd>
          </div>
          <div>
            <dt>{depth < 0 ? t.altitude : t.depth}</dt>
            <dd className="numeric">{Math.abs(depth).toFixed(0)} m</dd>
          </div>
          <div>
            <dt>{t.observing}</dt>
            <dd>
              <button className="species-link" onClick={() => follow(focusId)}>
                {BLUE_WHALE.commonName[language]}
              </button>
              {mode === 'follow' && (
                <button className="next-animal" onClick={() => follow(nextId)} aria-label={t.nextAnimal}>
                  {POD[memberIndex(focusId)].name[language]} ›
                </button>
              )}
            </dd>
          </div>
        </dl>
        <div className="controls">
          <p className="hint">{hint}</p>
          <div className="modes" role="group" aria-label={t.camera}>
            {MODES.map((m) => (
              <button key={m.id} aria-pressed={mode === m.id} onClick={() => setCameraMode(m.id)}>
                {t['label' in m ? m.label : m.id]}
              </button>
            ))}
            <button className="dive" onClick={() => setCameraMode(above ? 'cinematic' : 'surface')}>
              {above ? t.dive : t.surface}
            </button>
          </div>
          <label className="quality">
            {t.quality}
            <select value={quality} onChange={(e) => chooseQuality(e.target.value as QualityTier)}>
              {QUALITIES.map((id) => (
                <option key={id} value={id}>
                  {t[id]}
                </option>
              ))}
            </select>
          </label>
        </div>
      </footer>
    </div>
  )
}
