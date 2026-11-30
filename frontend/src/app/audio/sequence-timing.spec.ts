import { CompositionNote } from '../models/composition.model';
import { noteToFrequency } from './pitch';
import { notesInWindow, stepDuration } from './sequence-timing';

describe('Hauteur des notes', () => {
  it('convertit A4, C4 et D#4 en hertz', () => {
    expect(noteToFrequency('A4')).toBe(440);
    expect(noteToFrequency('C4')).toBeCloseTo(261.63, 2);
    expect(noteToFrequency('D#4')).toBeCloseTo(311.13, 2);
    expect(noteToFrequency('C5')).toBeCloseTo(2 * noteToFrequency('C4'));
  });

  it('rejette les hauteurs incompatibles avec le modèle', () => {
    for (const pitch of ['H4', 'Ab4', 'A', 'A10', 'a4']) {
      expect(() => noteToFrequency(pitch)).toThrow(RangeError);
    }
  });
});

describe('Chronologie du séquenceur', () => {
  const first: CompositionNote = { instrument: 'oud', pitch: 'C4', step: 0, duration: 2 };
  const second: CompositionNote = { instrument: 'piano', pitch: 'A4', step: 1, duration: 4 };

  it('calcule la durée d’une double croche', () => {
    expect(stepDuration(120)).toBe(0.125);
    expect(stepDuration(60)).toBe(0.25);
    expect(stepDuration(96)).toBe(0.15625);
    expect(() => stepDuration(0)).toThrow(RangeError);
  });

  it('inclut la borne de début et exclut la borne de fin', () => {
    expect(notesInWindow([second, first], 0.125, 4, 0, 0.125, false))
      .toEqual([{ note: first, start: 0, duration: 0.25 }]);
    expect(notesInWindow([second, first], 0.125, 4, 0.125, 0.25, false))
      .toEqual([{ note: second, start: 0.125, duration: 0.5 }]);
    expect(notesInWindow([first, second], 0.125, 4, 0.5, 0.75, false)).toEqual([]);
  });

  it('programme les débuts de notes de part et d’autre d’une frontière de boucle', () => {
    const last = { ...second, step: 3 };
    expect(notesInWindow([first, last], 0.125, 4, 0.35, 0.625, true)).toEqual([
      { note: last, start: 0.375, duration: 0.5 },
      { note: first, start: 0.5, duration: 0.25 },
    ]);
  });
});
