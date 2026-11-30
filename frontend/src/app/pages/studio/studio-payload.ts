import type { CompositionNote, CreateComposition } from '../../models/composition.model';

export const DEFAULT_TITLE = 'Mélodie sans titre';

export function buildStudioPayload(draft: Omit<CreateComposition, 'notes'> & { notes: readonly CompositionNote[] }): CreateComposition {
  const { title, description, mood, tempo, coverColor, notes } = draft;
  return {
    title: title.trim() || DEFAULT_TITLE,
    description,
    ...(mood ? { mood } : {}),
    tempo,
    coverColor,
    notes: notes.map(({ instrument, pitch, step, duration }) => ({ instrument, pitch, step, duration })),
  };
}
