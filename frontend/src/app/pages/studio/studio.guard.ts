import { CanDeactivateFn } from '@angular/router';

export interface StudioDraft {
  hasUnsavedChanges(): boolean;
}

export const pendingStudioChanges: CanDeactivateFn<StudioDraft> = (studio) =>
  !studio.hasUnsavedChanges() || confirm('Quitter le studio sans enregistrer vos changements ?');
