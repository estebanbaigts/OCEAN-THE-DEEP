import { useEffect } from 'react'
import { audio } from '../audio/AudioEngine'
import { useStrings } from '../i18n/ui'
import { devParams } from '../core/devParams'
import type { QualityTier } from '../core/quality'
import type { Language } from '../i18n/languages'
import { useExperience, type CameraMode } from '../core/store'
import { world } from '../core/world'
import { ZONES, type ZoneId } from '../scene/environments/zones'
import { OceanCanvas } from '../scene/OceanCanvas'
import { LEAD } from '../scene/whale/feeding'
import { Caption } from '../ui/Caption'
import { FrameRate } from '../ui/FrameRate'
import { Hud, watchFeeding } from '../ui/Hud'
import { Intro } from '../ui/Intro'
import { Outro } from '../ui/Outro'
import { SpeciesPanel } from '../ui/SpeciesPanel'
import { TapHint } from '../ui/TapHint'
import { Transition } from '../ui/Transition'
import { useShortcuts } from '../ui/useShortcuts'
import { useTouchInterface } from '../ui/useTouchInterface'

function applyDevParams() {
  const state = useExperience.getState()
  if (devParams.language) state.setLanguage(devParams.language as Language)
  if (!devParams.skip && devParams.intro === undefined && devParams.feed === undefined) return
  world.time = devParams.time ?? 90
  if (devParams.intro !== undefined) {
    world.intro = devParams.intro
    useExperience.setState({ phase: 'intro' })
    return
  }
  state.enter()
  if (devParams.zone && devParams.zone in ZONES) {
    const zone = devParams.zone as ZoneId
    useExperience.setState({ zone, focusId: ZONES[zone].members[0].id })
  }
  if (devParams.clean) useExperience.setState({ uiHidden: true })
  if (devParams.mode) state.setCameraMode(devParams.mode as CameraMode)
  if (devParams.focus) useExperience.setState({ focusId: devParams.focus })
  if (devParams.quality) state.chooseQuality(devParams.quality as QualityTier)
  if (devParams.overcast) state.toggleWeather()
  if (devParams.feed !== undefined) {
    world.feedRequest = world.time - LEAD - devParams.feed
    watchFeeding()
  }
}

applyDevParams()

export function App() {
  const phase = useExperience((s) => s.phase)
  const uiHidden = useExperience((s) => s.uiHidden)
  const uiIdle = useExperience((s) => s.uiIdle)
  const soundOn = useExperience((s) => s.soundOn)
  const language = useExperience((s) => s.language)
  const t = useStrings()
  useShortcuts()
  useTouchInterface()
  useEffect(() => {
    document.documentElement.lang = language
  }, [language])
  useEffect(() => audio.setEnabled(soundOn), [soundOn])

  return (
    <main className={['ocean', uiHidden && 'ui-hidden', uiIdle && 'ui-idle'].filter(Boolean).join(' ')}>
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
          <Transition />
          <TapHint />
          <Outro />
        </>
      )}
    </main>
  )
}
