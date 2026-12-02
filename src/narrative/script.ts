/** Every line of narration in one place. Factual lines are backed by `data/species.ts`. */
export const NARRATION = {
  title: 'OCEAN',
  subtitle: 'THE DEEP',
  tagline: 'An encounter beyond imagination.',
  arrival: 'Somewhere beneath the surface, a giant is moving.',
  reveal: 'The blue whale. The largest animal ever known to have lived on Earth.',
  /** One optional line per cinematic shot, in shot order. */
  shots: [
    'Somewhere beneath the surface, a giant is moving.',
    'The blue whale. The largest animal ever known to have lived on Earth.',
    'Its diet is mainly krill, among the smallest of prey.',
    'Whaling greatly reduced its numbers. Today they are rising again.',
    'Each slow stroke of the flukes carries it further into the blue.',
    null,
  ] as (string | null)[],
}
