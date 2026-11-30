import { Instrument } from './instrument';
import { pluck } from './plucked-string';

export const oud = {
  id: 'oud',
  name: 'Oud',
  color: 'var(--chocolate)',
  description: 'Une corde grave qui glisse vers sa note avant de s’éteindre dans le bois.',
  play(context, destination, frequency, duration, when) {
    return pluck(context, destination, frequency, duration, when, {
      cutoff: 1550, feedback: 0.967, slideCents: 19, level: 0.3,
    });
  },
} satisfies Instrument;
