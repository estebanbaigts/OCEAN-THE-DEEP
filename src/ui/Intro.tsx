import { useEffect, useRef } from 'react'
import { audio } from '../audio/AudioEngine'
import { useExperience } from '../core/store'
import { createIntroTimeline, skipIntro } from '../narrative/introTimeline'
import { NARRATION } from '../narrative/script'

export function Intro() {
  const phase = useExperience((s) => s.phase)
  const ready = useExperience((s) => s.introReady)
  const root = useRef<HTMLDivElement>(null)
  const timeline = useRef<ReturnType<typeof createIntroTimeline> | null>(null)

  useEffect(() => {
    if (phase !== 'intro' || !root.current) return
    timeline.current = createIntroTimeline(root.current)
    return () => {
      timeline.current?.kill()
    }
  }, [phase])

  const begin = (withSound: boolean) => {
    // Audio must be unlocked inside the click handler itself.
    audio.setEnabled(withSound)
    useExperience.getState().begin(withSound)
  }

  return (
    <div className="intro" ref={root}>
      {phase === 'gate' ? (
        <div className="gate">
          <p className="gate-note">A film you can swim through</p>
          <button className="button" onClick={() => begin(true)} autoFocus>
            Begin with sound
          </button>
          <button className="link" onClick={() => begin(false)}>
            Begin in silence
          </button>
        </div>
      ) : (
        <>
          <div className="veil" />
          <header className="title">
            <h1 className="title-main">{NARRATION.title}</h1>
            <h2 className="title-sub">{NARRATION.subtitle}</h2>
            <p className="title-tag">“{NARRATION.tagline}”</p>
          </header>
          {ready ? (
            <button className="button enter" onClick={() => useExperience.getState().enter()}>
              Enter the ocean
            </button>
          ) : (
            <button className="link skip" onClick={() => timeline.current && skipIntro(timeline.current)}>
              Skip
            </button>
          )}
        </>
      )}
    </div>
  )
}
