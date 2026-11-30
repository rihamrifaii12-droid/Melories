import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { SequencerService } from '../../audio/sequencer.service';
import { Composition } from '../../models/composition.model';
import { CompositionsPage } from './compositions';

describe('CompositionsPage', () => {
  const composition: Composition = {
    _id: 'composition-1', title: 'Souvenir', mood: 'nostalgie', description: '',
    createdAt: '2026-11-29', updatedAt: '2026-11-30', scenes: [],
    notes: [{ instrument: 'oud', pitch: 'C4', step: 0, duration: 2 }],
  };
  const second = { ...composition, _id: 'composition-2', title: 'Mélodie ancienne' };
  const isPlaying = signal(false);
  const play = vi.fn(async () => isPlaying.set(true));
  const stop = vi.fn(() => isPlaying.set(false));
  const pause = vi.fn(() => isPlaying.set(false));
  let fixture: ComponentFixture<CompositionsPage>;
  let http: HttpTestingController;
  let view: HTMLElement;

  beforeEach(() => {
    play.mockClear();
    stop.mockClear();
    pause.mockClear();
    isPlaying.set(false);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
        { provide: SequencerService, useValue: { isPlaying, play, stop, pause } },
      ],
    });
    fixture = TestBed.createComponent(CompositionsPage);
    http = TestBed.inject(HttpTestingController);
    view = fixture.nativeElement;
    fixture.detectChanges();
  });
  afterEach(() => http.verify());

  function flushPage(page: number, docs: Composition[], totalPages = 1): void {
    http.expectOne(`/api/compositions?page=${page}&limit=9`).flush({
      docs, totalDocs: totalPages === 1 ? docs.length : 10, page, totalPages,
      hasPrevPage: page > 1, hasNextPage: page < totalPages,
    });
    fixture.detectChanges();
  }

  function button(label: string, root: ParentNode = view): HTMLButtonElement {
    return [...root.querySelectorAll<HTMLButtonElement>('button')].find((item) => item.textContent?.trim() === label)!;
  }

  it('affiche les pochettes, les liens, le total et les extrémités de pagination', () => {
    expect(view.querySelectorAll('.skeleton')).toHaveLength(3);
    flushPage(1, [composition], 2);
    expect(view.querySelector('.project-card h3')?.textContent).toBe('Souvenir');
    expect(view.querySelector('a[href="/studio/composition-1"]')?.textContent).toBe('Ouvrir dans le studio');
    expect(view.querySelector('a[href="/compositions/composition-1"]')?.textContent).toBe('Souvenirs');
    expect(view.querySelector('.count-badge')?.textContent).toBe('10 mélodies, 10 souvenirs');
    expect([...view.querySelectorAll('time')].map((value) => value.textContent)).toEqual(['le 29 nov. 2026', 'le 30 nov. 2026']);
    const nav = view.querySelector('.archive-pagination')!;
    expect(button('Première', nav).disabled).toBe(true);
    expect(button('Précédente', nav).disabled).toBe(true);
    expect(button('Suivante', nav).disabled).toBe(false);
    button('Dernière', nav).click();
    flushPage(2, [second], 2);
    expect(view.querySelector('.project-card h3')?.textContent).toBe('Mélodie ancienne');
    expect(nav.querySelector('[aria-live]')?.textContent).toBe('Page 2 sur 2');
    expect(button('Suivante', nav).disabled).toBe(true);
    expect(button('Dernière', nav).disabled).toBe(true);
    expect(button('Précédente', nav).disabled).toBe(false);
    button('Première', nav).click();
    flushPage(1, [composition], 2);
  });

  it('invite à composer dans l’état vide et masque la pagination', () => {
    flushPage(1, []);
    expect(view.querySelector('form')).toBeNull();
    expect(view.querySelector('.collection-heading a[href="/studio"]')?.textContent).toBe('Nouvelle mélodie');
    expect(view.querySelector('.empty h2')?.textContent).toBe('Votre histoire musicale commence ici.');
    expect(view.querySelector('.empty a[href="/studio"]')?.textContent).toBe('Composer ma première mélodie');
    expect(view.querySelector('.empty svg')).not.toBeNull();
    expect(view.querySelector('.archive-pagination')).toBeNull();
  });

  it('permet de relancer le chargement après une erreur', () => {
    http.expectOne('/api/compositions?page=1&limit=9').flush({}, { status: 503, statusText: 'Unavailable' });
    fixture.detectChanges();
    expect(view.querySelector('[role="alert"]')?.textContent).toContain('Impossible de charger');
    button('Réessayer').click();
    flushPage(1, [composition]);
    expect(view.querySelector('.project-card h3')?.textContent).toBe('Souvenir');
  });

  it('annule le renommage avec Échap et valide le titre avec Entrée', () => {
    flushPage(1, [composition]);
    button('Renommer').click();
    fixture.detectChanges();
    let input = view.querySelector<HTMLInputElement>('.rename input')!;
    expect(input.value).toBe('Souvenir');
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(view.querySelector('.rename')).toBeNull();
    http.expectNone('/api/compositions/composition-1');

    button('Renommer').click();
    fixture.detectChanges();
    input = view.querySelector<HTMLInputElement>('.rename input')!;
    input.value = ' Souvenir renommé ';
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    const request = http.expectOne('/api/compositions/composition-1');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ title: 'Souvenir renommé' });
    const updated = { ...composition, title: 'Souvenir renommé' };
    request.flush(updated);
    flushPage(1, [updated]);
    expect(view.querySelector('.project-card h3')?.textContent).toBe(updated.title);
  });

  it('supprime uniquement après confirmation puis recharge la collection', () => {
    flushPage(1, [composition]);
    const dialog = view.querySelector('dialog')!;
    dialog.showModal = () => { dialog.open = true; };
    dialog.close = () => { dialog.open = false; dialog.dispatchEvent(new Event('close')); };
    const deleteButton = button('Supprimer', view.querySelector('.project-card')!);
    deleteButton.click();
    fixture.detectChanges();
    expect(dialog.open).toBe(true);
    expect(dialog.querySelector('h2')?.textContent).toBe('Supprimer « Souvenir » ?');
    http.expectNone('/api/compositions/composition-1');
    button('Annuler', dialog).click();
    http.expectNone('/api/compositions/composition-1');
    deleteButton.click();
    fixture.detectChanges();
    button('Supprimer', dialog).click();
    const request = http.expectOne('/api/compositions/composition-1');
    expect(request.request.method).toBe('DELETE');
    request.flush(null, { status: 204, statusText: 'No Content' });
    flushPage(1, []);
    expect(dialog.open).toBe(false);
    expect(view.querySelector('.empty')).not.toBeNull();
  });

  it('met en pause et arrête le premier morceau avant le second', async () => {
    flushPage(1, [composition, second]);
    const [first, next] = view.querySelectorAll('mel-record-sleeve');
    button('Écouter', first).click();
    await fixture.whenStable();
    expect(play).toHaveBeenLastCalledWith(composition.notes, 96, { stepCount: 32 });
    expect(first.querySelector('.is-playing')).not.toBeNull();
    button('Pause', first).click();
    fixture.detectChanges();
    expect(pause).toHaveBeenCalledOnce();
    button('Écouter', first).click();
    await fixture.whenStable();
    expect(play).toHaveBeenLastCalledWith();

    button('Écouter', next).click();
    await fixture.whenStable();
    expect(stop.mock.invocationCallOrder.at(-1)!).toBeLessThan(play.mock.invocationCallOrder.at(-1)!);
    expect(view.querySelectorAll('.is-playing')).toHaveLength(1);
    expect(next.querySelector('.is-playing')).not.toBeNull();
  });
});
