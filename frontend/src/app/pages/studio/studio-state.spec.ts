import { vi } from 'vitest';
import { StudioStateService } from './studio-state.service';
import { pendingStudioChanges } from './studio.guard';

describe('StudioStateService', () => {
  it('ajoute une note, la retire depuis un pas tenu et annule les deux opérations', () => {
    const state = new StudioStateService();
    state.duration.set(4);
    expect(state.toggleNote('C4', 2)).toEqual({ instrument: 'piano', pitch: 'C4', step: 2, duration: 4 });
    expect(state.isDirty()).toBe(true);
    state.toggleNote('C4', 4);
    expect(state.notes()).toEqual([]);
    state.undo();
    expect(state.notes()).toHaveLength(1);
    state.undo();
    expect(state.notes()).toEqual([]);
    expect(state.isDirty()).toBe(false);
  });

  it('construit le payload et conserve les instruments utilisés', () => {
    const state = new StudioStateService();
    state.title.set(' Une lettre ');
    state.mood.set('nostalgie');
    state.tempo.set(108);
    state.coverColor.set('#858B60');
    state.toggleNote('C4', 0);
    state.activeInstrument.set('oud');
    state.duration.set(8);
    state.toggleNote('E4', 4);
    state.toggleNote('G4', 12);

    expect(state.instrumentsUsed()).toEqual(['piano', 'oud']);
    expect(state.payload()).toEqual({
      title: 'Une lettre', description: '', mood: 'nostalgie', tempo: 108, coverColor: '#858B60',
      notes: [
        { instrument: 'piano', pitch: 'C4', step: 0, duration: 1 },
        { instrument: 'oud', pitch: 'E4', step: 4, duration: 8 },
        { instrument: 'oud', pitch: 'G4', step: 12, duration: 8 },
      ],
    });
    state.markSaved(state.payload());
    expect(state.isDirty()).toBe(false);
    state.clear();
    expect(state.instrumentsUsed()).toEqual([]);
    state.undo();
    expect(state.isDirty()).toBe(false);
  });

  it('refuse une durée qui dépasse la grille', () => {
    const state = new StudioStateService();
    state.duration.set(8);
    expect(state.toggleNote('C4', 31)).toMatch(/dépasse la grille/);
    expect(state.notes()).toEqual([]);
  });
});

describe('pendingStudioChanges', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('laisse partir un studio intact et demande confirmation pour un brouillon', () => {
    const confirm = vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true);
    vi.stubGlobal('confirm', confirm);
    const guard = (dirty: boolean) => pendingStudioChanges(
      { hasUnsavedChanges: () => dirty }, {} as never, {} as never, {} as never,
    );
    expect(guard(false)).toBe(true);
    expect(confirm).not.toHaveBeenCalled();
    expect(guard(true)).toBe(false);
    expect(guard(true)).toBe(true);
  });
});
