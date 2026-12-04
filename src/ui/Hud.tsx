import { useExperience, type CameraMode } from '../core/store'
import { world } from '../core/world'
import { createFeeding, feeding, requestFeed, TOLD } from '../scene/whale/feeding'
import type { QualityTier } from '../core/quality'
import { memberIndex, POD } from '../scene/whale/pod'
import { useStrings, type UiStrings } from '../i18n/ui'
import { AUTHOR } from './author'
import { Credits } from './Credits'
import { LanguageSwitch } from './LanguageSwitch'
import { environment, ENVIRONMENTS, isOpen } from '../scene/environments/registry'
import { hasSurfacer, ZONES, type ZoneId } from '../scene/environments/zones'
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

const meal = createFeeding()

/** Calls the feeding animal to lunge (or rejoins the lunge under way) and follows it. */
export function watchFeeding() {
  const state = useExperience.getState()
  world.feedRequest = requestFeed(world.time, world.feedRequest)
  state.follow(POD.find((m) => m.feeds)!.id)
  state.setSpeciesOpen(false)
}

export function Hud() {
  const mode = useExperience((s) => s.cameraMode)
  const depth = useExperience((s) => s.depth)
  const soundOn = useExperience((s) => s.soundOn)
  const quality = useExperience((s) => s.quality)
  const focusId = useExperience((s) => s.focusId)
  const zone = useExperience((s) => s.zone)
  const language = useExperience((s) => s.language)
  const weather = useExperience((s) => s.weather)
  const t = useStrings()
  const { setCameraMode, follow, travel, toggleSound, toggleWeather, toggleUi, chooseQuality } = useExperience.getState()
  const { members, species } = ZONES[zone]
  const index = memberIndex(focusId, members)
  const member = members[index]
  const above = mode === 'surface'
  // "The Surface" of the navigation is the view above The Blue; above another zone, one is still in that zone.
  const atSurface = above && zone === 'blue'
  // Once the lunge has been told, a new one has to wait for the whale to finish. The depth readout re-renders this often enough.
  const spent = feeding(world.time, world.feedRequest, meal).u >= TOLD
  const hint = t[MODES.find((m) => m.id === mode)?.hint ?? 'hintSurface']

  return (
    <div className="hud">
      <header className="top">
        <div className="brand">
          <span className="logo">OCEAN</span>
          <a className="byline" href={AUTHOR.url} target="_blank" rel="noreferrer">
            by {AUTHOR.handle}
          </a>
        </div>
        <nav aria-label={t.environments}>
          {ENVIRONMENTS.map((e) => (
            // Only the zones with a scene, and the view from the surface, can be travelled to.
            <button key={e.id} className="nav-item" disabled={!isOpen(e)} aria-current={e.id === (atSurface ? 'surface' : zone) || undefined} onClick={() => travel(e.id as ZoneId | 'surface')}>
              {e.name[language]}
              {!isOpen(e) && <small>{t.comingSoon}</small>}
            </button>
          ))}
        </nav>
        <div className="tools">
          <button className="icon" onClick={toggleSound} aria-pressed={soundOn} aria-label={soundOn ? t.muteSound : t.enableSound}>
            <SoundIcon on={soundOn} />
          </button>
          {/* No weather reaches a zone without a surface to visit. */}
          {hasSurfacer(zone) && (
            <button className="weather" onClick={toggleWeather} title={t.weather}>
              {weather === 'sunny' ? `☀ ${t.sunny}` : `☁ ${t.overcast}`}
            </button>
          )}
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
            <dd>{(atSurface ? ENVIRONMENTS[0] : environment(zone)).name[language]}</dd>
          </div>
          <div>
            <dt>{depth < 0 ? t.altitude : t.depth}</dt>
            <dd className="numeric">{Math.abs(depth).toFixed(0)} m</dd>
          </div>
          <div>
            <dt>{t.observing}</dt>
            <dd>
              <button className="species-link" onClick={() => follow(focusId)}>
                {species.commonName[language]}
              </button>
              {mode === 'follow' && members.length > 1 && (
                <button className="next-animal" onClick={() => follow(members[(index + 1) % members.length].id)} aria-label={t.nextAnimal}>
                  {member.name[language]} ›
                </button>
              )}
            </dd>
          </div>
        </dl>
        <div className="controls">
          <p className="hint">{hint}</p>
          {members.some((m) => m.feeds) && (
            <button className="feed" onClick={watchFeeding} disabled={spent}>
              {t.watchFeeding}
            </button>
          )}
          <div className="modes" role="group" aria-label={t.camera}>
            {MODES.map((m) => (
              <button key={m.id} aria-pressed={mode === m.id} onClick={() => setCameraMode(m.id)}>
                {t['label' in m ? m.label : m.id]}
              </button>
            ))}
            {hasSurfacer(zone) && (
              <button className="dive" onClick={() => setCameraMode(above ? 'cinematic' : 'surface')}>
                {above ? t.dive : t.surface}
              </button>
            )}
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
