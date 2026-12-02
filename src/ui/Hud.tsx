import { useExperience, type CameraMode } from '../core/store'
import type { QualityTier } from '../core/quality'
import { BLUE_WHALE } from '../data/species'
import { ACTIVE_ENVIRONMENT, ENVIRONMENTS } from '../scene/environments/registry'
import { toggleFullscreen } from './useShortcuts'

const MODES: { id: CameraMode; label: string; hint: string }[] = [
  { id: 'cinematic', label: 'Cinematic', hint: 'The film directs itself' },
  { id: 'follow', label: 'Follow', hint: 'Drag to orbit, scroll to zoom' },
  { id: 'observe', label: 'Observe', hint: 'A still camera as the animal passes' },
  { id: 'free', label: 'Explore', hint: 'WASD or arrows to swim, Q/E down and up, drag to look, scroll or pinch to glide' },
]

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
  const { setCameraMode, followWhale, toggleSound, toggleUi, setQuality } = useExperience.getState()
  const above = mode === 'surface'
  const hint = MODES.find((m) => m.id === mode)?.hint ?? 'Drag to look around'

  return (
    <div className="hud">
      <header className="top">
        <span className="logo">OCEAN</span>
        <nav aria-label="Environments">
          {ENVIRONMENTS.map((e) => (
            <button key={e.id} className="nav-item" disabled={!e.Scene} aria-current={e === ACTIVE_ENVIRONMENT || undefined} title={e.Scene ? e.name : `${e.name}: coming later`}>
              {e.name}
            </button>
          ))}
        </nav>
        <div className="tools">
          <button className="icon" onClick={toggleSound} aria-pressed={soundOn} aria-label={soundOn ? 'Mute sound' : 'Enable sound'}>
            <SoundIcon on={soundOn} />
          </button>
          <button className="text-tool" onClick={toggleFullscreen} title="Full screen (F)">
            Full screen
          </button>
          <button className="text-tool" onClick={toggleUi} title="Hide interface (H)">
            Hide UI
          </button>
        </div>
      </header>

      <footer className="bottom">
        <dl className="readout">
          <div>
            <dt>Environment</dt>
            <dd>{above ? 'The Surface' : ACTIVE_ENVIRONMENT.name}</dd>
          </div>
          <div>
            <dt>{depth < 0 ? 'Altitude' : 'Depth'}</dt>
            <dd className="numeric">{Math.abs(depth).toFixed(0)} m</dd>
          </div>
          <div>
            <dt>Observing</dt>
            <dd>
              <button className="species-link" onClick={followWhale}>
                {BLUE_WHALE.commonName}
              </button>
            </dd>
          </div>
        </dl>
        <div className="controls">
          <p className="hint">{hint}</p>
          <div className="modes" role="group" aria-label="Camera">
            {MODES.map((m) => (
              <button key={m.id} aria-pressed={mode === m.id} onClick={() => setCameraMode(m.id)}>
                {m.label}
              </button>
            ))}
            <button className="dive" onClick={() => setCameraMode(above ? 'cinematic' : 'surface')}>
              {above ? 'Dive ↓' : 'Surface ↑'}
            </button>
          </div>
          <label className="quality">
            Quality
            <select value={quality} onChange={(e) => setQuality(e.target.value as QualityTier)}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </label>
        </div>
      </footer>
    </div>
  )
}
