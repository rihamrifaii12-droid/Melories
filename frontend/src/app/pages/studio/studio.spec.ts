import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { vi } from 'vitest';
import { routes } from '../../app.routes';
import { WavExportService } from '../../audio/wav-export.service';
import { AuthService } from '../../auth/auth.service';
import { Composition, Scene } from '../../models/composition.model';
import { StudioPage } from './studio';

@Component({ template: '<p>Autre page</p>' })
class Destination {}

describe('StudioPage', () => {
  const song: Composition = {
    _id: 'song-a', title: 'Été', description: 'Un souvenir', tempo: 96, coverColor: '#702D3D',
    scenes: [], notes: [{ instrument: 'piano', pitch: 'C4', step: 0, duration: 2 }],
    createdAt: '', updatedAt: '',
  };
  const scene: Scene = { _id: 'scene-a', title: 'Été', description: '', order: 1, emotion: 'joie', color: '#702D3D' };
  const file = new File([new Uint8Array([82, 73, 70, 70])], 'Été.wav', { type: 'audio/wav' });
  const render = vi.fn(async () => file);
  let http: HttpTestingController;
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    render.mockClear();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(), provideHttpClientTesting(),
        provideRouter([{ path: 'autre', component: Destination }, ...routes]),
        { provide: AuthService, useValue: { isAuthenticated: () => true, currentUser: () => null } },
        { provide: WavExportService, useValue: { render } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  async function openSong(): Promise<StudioPage> {
    const studio = await harness.navigateByUrl('/studio/song-a', StudioPage);
    http.expectOne('/api/compositions/song-a').flush(song);
    harness.detectChanges();
    return studio;
  }

  it('présélectionne uniquement un identifiant d’instrument valide fourni par l’URL', async () => {
    const studio = await harness.navigateByUrl('/studio?instrument=oud', StudioPage);
    expect(studio.state.activeInstrument()).toBe('oud');
    expect(harness.routeNativeElement?.querySelectorAll('.instruments button')).toHaveLength(6);
    expect(harness.routeNativeElement?.querySelector('.instruments [aria-pressed="true"]')?.textContent?.trim()).toBe('Oud');
    await harness.navigateByUrl('/autre', Destination);
    const withInvalid = await harness.navigateByUrl('/studio?instrument=constructor', StudioPage);
    expect(withInvalid.state.activeInstrument()).toBe('piano');
  });

  it('crée par POST au premier enregistrement puis ouvre l’adresse de la mélodie', async () => {
    const studio = await harness.navigateByUrl('/studio', StudioPage);
    expect(harness.routeNativeElement?.querySelectorAll('button.cell')).toHaveLength(480);
    await studio.exportAudio();
    expect(render).not.toHaveBeenCalled();
    studio.state.title.set('Été');
    studio.state.duration.set(2);
    studio.state.toggleNote('C4', 0);
    const saving = studio.save();
    const create = http.expectOne('/api/compositions');
    expect(create.request.method).toBe('POST');
    expect(create.request.body).toEqual({ title: 'Été', description: '', tempo: 96, coverColor: '#702D3D', notes: song.notes });
    create.flush(song, { status: 201, statusText: 'Created' });
    await saving;
    expect(TestBed.inject(Router).url, studio.error()).toBe('/studio/song-a');
    harness.detectChanges();
    http.expectOne('/api/compositions/song-a').flush(song);
    harness.detectChanges();
    expect(harness.routeNativeElement?.textContent).toContain('Mélodie enregistrée');
  });

  it('enregistre les modifications par PATCH en préservant la description', async () => {
    const studio = await openSong();
    studio.state.tempo.set(114);
    const saving = studio.save();
    const patch = http.expectOne('/api/compositions/song-a');
    expect(patch.request.method).toBe('PATCH');
    expect(patch.request.body).toEqual({
      title: 'Été', description: 'Un souvenir', tempo: 114, coverColor: '#702D3D', notes: song.notes,
    });
    patch.flush({ ...song, tempo: 114 });
    await saving;
    expect(studio.hasUnsavedChanges()).toBe(false);
    expect(studio.notice()).toBe('Mélodie enregistrée');
  });

  it.each(['POST', 'PATCH'])('enregistre et termine par %s, puis recharge la première page', async (method) => {
    await harness.navigateByUrl('/compositions');
    http.expectOne('/api/compositions?page=1&limit=9').flush({
      docs: [song], totalDocs: 10, page: 1, totalPages: 2, hasPrevPage: false, hasNextPage: true,
    });
    harness.detectChanges();
    harness.routeNativeElement?.querySelector<HTMLButtonElement>('.archive-pagination button:last-child')?.click();
    http.expectOne('/api/compositions?page=2&limit=9').flush({
      docs: [song], totalDocs: 10, page: 2, totalPages: 2, hasPrevPage: true, hasNextPage: false,
    });

    const studio = method === 'POST' ? await harness.navigateByUrl('/studio', StudioPage) : await openSong();
    studio.state.title.set('Nouvelle chanson');
    studio.state.activeInstrument.set('oud');
    studio.state.toggleNote('E4', 4);
    studio.state.activeInstrument.set('piano');
    studio.state.toggleNote('G4', 8);
    studio.state.toggleNote('G4', 10);
    harness.detectChanges();
    const confirm = vi.fn(() => false);
    vi.stubGlobal('confirm', confirm);

    const save = vi.spyOn(studio, 'save');
    const finish = harness.routeNativeElement!.querySelector<HTMLButtonElement>('.studio-header button[data-variant="primary"]')!;
    expect(finish.textContent).toContain('Enregistrer et terminer');
    finish.click();
    const request = http.expectOne(method === 'POST' ? '/api/compositions' : '/api/compositions/song-a');
    expect(request.request.method).toBe(method);
    const saved = {
      ...song, ...request.request.body, _id: method === 'POST' ? 'new-song' : song._id,
      updatedAt: '2026-03-15T12:00:00Z',
    };
    request.flush(saved);
    await save.mock.results[0].value;
    expect(TestBed.inject(Router).url, studio.error()).toBe('/compositions');
    expect(confirm).not.toHaveBeenCalled();

    harness.detectChanges();
    http.expectOne('/api/compositions?page=1&limit=9').flush({
      docs: [saved, { ...song, _id: 'older' }], totalDocs: 2, page: 1, totalPages: 1,
      hasPrevPage: false, hasNextPage: false,
    });
    harness.detectChanges();
    const view = harness.routeNativeElement!;
    expect(view.querySelector('.archive-notice')?.textContent).toBe('« Nouvelle chanson » a rejoint vos créations');
    const first = view.querySelector('.project-card');
    expect(first?.querySelector('h3')?.textContent).toBe('Nouvelle chanson');
    const instruments = [...(first?.querySelectorAll('.instrument') ?? [])].map((chip) => chip.textContent);
    expect(instruments.sort()).toEqual(['Oud', 'Piano']);
    expect(first?.querySelector('time:last-of-type')?.getAttribute('datetime')).toBe('2026-03-15T12:00:00Z');
  });

  it.each([
    [400, 'Le tempo doit être un nombre entre 40 et 200.'],
    [401, 'Votre session a expiré. Reconnectez-vous pour enregistrer.'],
    [404, 'Composition introuvable. Elle a peut-être été supprimée.'],
    [500, 'Le serveur n’a pas pu enregistrer la mélodie. Réessayez dans un instant.'],
  ] as const)('affiche l’échec de sauvegarde HTTP %s et garde le brouillon', async (status, message) => {
    const studio = await openSong();
    studio.state.title.set('Brouillon');
    const saving = studio.save('finish');
    http.expectOne('/api/compositions/song-a').flush(
      { message: 'Le tempo doit être un nombre entre 40 et 200.' },
      { status, statusText: 'Test' },
    );
    await saving;
    harness.detectChanges();
    expect(harness.routeNativeElement?.querySelector('[role="alert"]')?.textContent?.trim()).toBe(message);
    expect(studio.hasUnsavedChanges()).toBe(true);
    expect(studio.saving()).toBe(false);
    expect(TestBed.inject(Router).url).toBe('/studio/song-a');
  });

  it('garde le brouillon ouvert quand le départ est refusé', async () => {
    const studio = await openSong();
    studio.state.title.set('Brouillon');
    const confirm = vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true);
    vi.stubGlobal('confirm', confirm);
    await harness.navigateByUrl('/autre');
    expect(TestBed.inject(Router).url).toBe('/studio/song-a');
    await harness.navigateByUrl('/autre', Destination);
    expect(confirm).toHaveBeenCalledTimes(2);
  });

  it('journalise la cause réelle de l’échec WAV et affiche le détail', async () => {
    const studio = await openSong();
    const failure = new DOMException('Rendu audio interrompu', 'InvalidStateError');
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    render.mockRejectedValueOnce(failure);
    await studio.exportAudio();
    harness.detectChanges();

    const alert = harness.routeNativeElement?.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain('Impossible de générer le fichier WAV.');
    expect(alert?.querySelector('small')?.textContent).toBe('InvalidStateError: Rendu audio interrompu');
    expect(log).toHaveBeenCalledWith(expect.any(String), failure);
    expect(studio.exporting()).toBe(false);
  });

  it('ajoute une scène puis envoie le WAV via FormData', async () => {
    const studio = await openSong();
    await studio.exportAudio();
    expect(studio.rendered()?.file).toBe(file);
    studio.targetScene.set('new');
    const attached = studio.attachAudio();
    const create = http.expectOne('/api/compositions/song-a/scenes');
    expect(create.request.method).toBe('POST');
    expect(create.request.body.title).toBe('Été');
    create.flush({ ...song, scenes: [scene] });
    await Promise.resolve();
    const upload = http.expectOne('/api/compositions/song-a/scenes/scene-a/audio');
    expect(upload.request.method).toBe('POST');
    expect(upload.request.body).toBeInstanceOf(FormData);
    const uploaded = upload.request.body.get('audio') as File;
    expect(uploaded.name).toBe('Été.wav');
    expect(uploaded.type).toBe('audio/wav');
    upload.flush({ ...song, scenes: [scene] });
    await attached;
    expect(studio.exportNotice()).toContain('ajoutée à vos souvenirs');
  });

  it('affiche un lien vers Mes créations quand la composition est introuvable', async () => {
    await harness.navigateByUrl('/studio/inconnue', StudioPage);
    http.expectOne('/api/compositions/inconnue').flush({}, { status: 404, statusText: 'Not Found' });
    harness.detectChanges();
    expect(harness.routeNativeElement?.textContent).toContain('Composition introuvable.');
    expect(harness.routeNativeElement?.querySelector('a[href="/compositions"]')).not.toBeNull();
  });
});
