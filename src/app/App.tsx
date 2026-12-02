import { useEffect } from 'react'
import { audio } from '../audio/AudioEngine'
import { devParams } from '../core/devParams'
import { useExperience, type CameraMode } from '../core/store'
import { world } from '../core/world'
import { OceanCanvas } from '../scene/OceanCanvas'
import { Caption } from '../ui/Caption'
import { Hud } from '../ui/Hud'
import { Intro } from '../ui/Intro'
import { SpeciesPanel } from '../ui/SpeciesPanel'
import { Splash } from '../ui/Splash'
import { useShortcuts } from '../ui/useShortcuts'

function applyDevParams() {
  if (!devParams.skip && devParams.intro === undefined) return
  const state = useExperience.getState()
  world.time = devParams.time ?? 90
  if (devParams.intro !== undefined) {
    world.intro = devParams.intro
    useExperience.setState({ phase: 'intro' })
    return
  }
  state.enter()
  if (devParams.clean) useExperience.setState({ uiHidden: true })
  if (devParams.mode) state.setCameraMode(devParams.mode as CameraMode)
}

applyDevParams()

export function App() {
  const phase = useExperience((s) => s.phase)
  const uiHidden = useExperience((s) => s.uiHidden)
  const soundOn = useExperience((s) => s.soundOn)
  useShortcuts()
  useEffect(() => audio.setEnabled(soundOn), [soundOn])

  return (
    <main className={uiHidden ? 'ocean ui-hidden' : 'ocean'}>
      <OceanCanvas />
      <Splash />
      {phase !== 'experience' && devParams.intro === undefined && <Intro />}
      <Caption />
      {uiHidden && !devParams.clean && (
        <button className="restore" onClick={() => useExperience.getState().toggleUi()}>
          Show interface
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
