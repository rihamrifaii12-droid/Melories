const semitones: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export function noteToFrequency(pitch: string): number {
  const note = /^([A-G])(#?)([0-9])$/.exec(pitch);
  if (!note) throw new RangeError('La hauteur doit suivre le format C4 ou D#4.');

  const midi = (Number(note[3]) + 1) * 12 + semitones[note[1]] + (note[2] ? 1 : 0);
  return 440 * 2 ** ((midi - 69) / 12);
}
