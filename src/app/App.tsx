import { useEffect } from 'react'
import { audio } from '../audio/AudioEngine'
import { useStrings } from '../i18n/ui'
import { devParams } from '../core/devParams'
import type { QualityTier } from '../core/quality'
import type { Language } from '../i18n/languages'
import { useExperience, type CameraMode } from '../core/store'
import { world } from '../core/world'
import { OceanCanvas } from '../scene/OceanCanvas'
import { Caption } from '../ui/Caption'
import { FrameRate } from '../ui/FrameRate'
import { Hud } from '../ui/Hud'
import { Intro } from '../ui/Intro'
import { SpeciesPanel } from '../ui/SpeciesPanel'
import { useShortcuts } from '../ui/useShortcuts'

function applyDevParams() {
  const state = useExperience.getState()
  if (devParams.language) state.setLanguage(devParams.language as Language)
  if (!devParams.skip && devParams.intro === undefined) return
  world.time = devParams.time ?? 90
  if (devParams.intro !== undefined) {
    world.intro = devParams.intro
    useExperience.setState({ phase: 'intro' })
    return
  }
  state.enter()
  if (devParams.clean) useExperience.setState({ uiHidden: true })
  if (devParams.mode) state.setCameraMode(devParams.mode as CameraMode)
  if (devParams.focus) useExperience.setState({ focusId: devParams.focus })
  if (devParams.quality) state.chooseQuality(devParams.quality as QualityTier)
  if (devParams.overcast) state.toggleWeather()
}

applyDevParams()

export function App() {
  const phase = useExperience((s) => s.phase)
  const uiHidden = useExperience((s) => s.uiHidden)
  const soundOn = useExperience((s) => s.soundOn)
  const language = useExperience((s) => s.language)
  const t = useStrings()
  useShortcuts()
  useEffect(() => {
    document.documentElement.lang = language
  }, [language])
  useEffect(() => audio.setEnabled(soundOn), [soundOn])

  return (
    <main className={uiHidden ? 'ocean ui-hidden' : 'ocean'}>
      <OceanCanvas />
      {phase !== 'experience' && devParams.intro === undefined && <Intro />}
      <Caption />
      {devParams.fps && <FrameRate />}
      {uiHidden && !devParams.clean && (
        <button className="restore" onClick={() => useExperience.getState().toggleUi()}>
          {t.showUi}
        </button>
      )}
      {phase === 'experience' && (
        <>
          <Hud />
          <SpeciesPanel />
        </>
      )}
    </main>
  )
}
