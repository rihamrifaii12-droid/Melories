import { Instrument } from './instrument';
import { pluck } from './plucked-string';

export const guitare = {
  id: 'guitare',
  name: 'Guitare',
  color: 'var(--apricot)',
  description: 'Une corde pincée qui garde la chaleur des fins de journée.',
  play(context, destination, frequency, duration, when) {
    return pluck(context, destination, frequency, duration, when, {
      cutoff: 4200, feedback: 0.986, slideCents: 0, level: 0.26,
    });
  },
} satisfies Instrument;
