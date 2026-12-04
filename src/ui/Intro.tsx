import { useEffect, useRef } from 'react'
import { audio } from '../audio/AudioEngine'
import { useExperience } from '../core/store'
import { createIntroTimeline, skipIntro } from '../narrative/introTimeline'
import { useStrings } from '../i18n/ui'
import { TITLE } from '../narrative/script'
import { Credits } from './Credits'
import { LanguageSwitch } from './LanguageSwitch'
import { Signature } from './Signature'

export function Intro() {
  const phase = useExperience((s) => s.phase)
  const ready = useExperience((s) => s.introReady)
  const t = useStrings()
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
          <LanguageSwitch />
          <p className="gate-note">{t.gateNote}</p>
          <button className="button" onClick={() => begin(true)} autoFocus>
            {t.beginSound}
          </button>
          <button className="link" onClick={() => begin(false)}>
            {t.beginSilent}
          </button>
          <Signature />
          <Credits all />
        </div>
      ) : (
        <>
          <div className="veil" />
          <header className="title">
            <h1 className="title-main">{TITLE.main}</h1>
            <h2 className="title-sub">{TITLE.sub}</h2>
            <p className="title-tag">“{t.tagline}”</p>
          </header>
          {ready ? (
            <button className="button enter" onClick={() => useExperience.getState().enter()}>
              {t.enter}
            </button>
          ) : (
            <button className="link skip" onClick={() => timeline.current && skipIntro(timeline.current)}>
              {t.skip}
            </button>
          )}
        </>
      )}
    </div>
  )
}
