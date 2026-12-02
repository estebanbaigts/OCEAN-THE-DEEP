import gsap from 'gsap'
import { audio } from '../audio/AudioEngine'
import { useExperience } from '../core/store'
import { world } from '../core/world'
import { INTRO_DURATION, INTRO_START_TIME } from './timing'

/**
 * The opening film. A single GSAP timeline owns both the typography and the
 * camera progress (`world.intro`), which keeps image and words in step.
 */
export function createIntroTimeline(root: HTMLElement) {
  const q = gsap.utils.selector(root)
  const state = useExperience.getState()
  world.time = INTRO_START_TIME
  world.intro = 0

  const timeline = gsap.timeline({ onComplete: () => useExperience.getState().finishIntro() })
  timeline
    .to(world, { intro: 1, duration: INTRO_DURATION, ease: 'none' }, 0)
    .fromTo(q('.veil'), { opacity: 1 }, { opacity: 0.86, duration: 2.5, ease: 'sine.inOut' }, 0)
    .to(q('.veil'), { opacity: 0, duration: 6, ease: 'power2.inOut' }, 3)
    .fromTo(q('.title-main'), { opacity: 0, letterSpacing: '0.9em' }, { opacity: 1, letterSpacing: '0.46em', duration: 4.5, ease: 'power3.out' }, 1.2)
    .fromTo(q('.title-sub'), { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 2.5, ease: 'power2.out' }, 2.8)
    .fromTo(q('.title-tag'), { opacity: 0 }, { opacity: 0.85, duration: 2 }, 4.2)
    .to(q('.title'), { opacity: 0, filter: 'blur(8px)', duration: 2, ease: 'power2.in' }, 8.6)
    .call(() => useExperience.getState().setCaption('arrival'), [], 13.5)
    .call(
      () => {
        // A slow recording of the first line is allowed to finish.
        gsap.delayedCall(audio.speechLeft(), () => {
          if (useExperience.getState().phase === 'intro') useExperience.getState().setCaption('reveal')
        })
      },
      [],
      20.5,
    )
    .set({}, {}, INTRO_DURATION)

  if (state.phase !== 'intro') timeline.pause()
  return timeline
}

export function skipIntro(timeline: gsap.core.Timeline) {
  world.time = INTRO_START_TIME + INTRO_DURATION
  timeline.progress(1)
  useExperience.getState().setCaption('reveal')
}
