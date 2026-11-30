import { FrDatePipe } from './fr-date.pipe';

describe('FrDatePipe', () => {
  const pipe = new FrDatePipe();

  it('formate une date en français', () => {
    expect(pipe.transform('2026-11-30')).toBe('le 30 nov. 2026');
    expect(pipe.transform(new Date(2026, 10, 30, 12))).toBe('le 30 nov. 2026');
  });

  it('affiche un tiret pour une date manquante ou invalide', () => {
    expect(pipe.transform(null)).toBe('—');
    expect(pipe.transform('invalide')).toBe('—');
  });
});
