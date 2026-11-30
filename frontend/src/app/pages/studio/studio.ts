import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, DestroyRef, HostListener, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, distinctUntilChanged, firstValueFrom, map, of, switchMap, tap } from 'rxjs';
import { AudioEngineService } from '../../audio/audio-engine.service';
import { INSTRUMENTS } from '../../audio/instruments/registry';
import { SequencerService } from '../../audio/sequencer.service';
import { stepDuration } from '../../audio/sequence-timing';
import { WavExportService } from '../../audio/wav-export.service';
import { CompositionInstrument, CompositionNote, Scene } from '../../models/composition.model';
import { CompositionService } from '../../services/composition.service';
import { MelButtonComponent } from '../../ui/button/button';
import { KnobComponent } from '../../ui/knob/knob';
import { SectionLabelComponent } from '../../ui/section-label/section-label';
import { InstrumentEngravingComponent } from '../../ui/instrument-engraving/instrument-engraving';
import { StudioGridComponent } from './studio-grid';
import { DEFAULT_TITLE, DURATIONS, GRID_STEPS, MOODS, StudioStateService } from './studio-state.service';
import { StudioVisualizerComponent } from './studio-visualizer';

const keys = [
  { pitch: 'C4', label: 'Do', key: 'A' }, { pitch: 'D4', label: 'Ré', key: 'S' },
  { pitch: 'E4', label: 'Mi', key: 'D' }, { pitch: 'F4', label: 'Fa', key: 'F' },
  { pitch: 'G4', label: 'Sol', key: 'G' }, { pitch: 'A4', label: 'La', key: 'H' },
  { pitch: 'B4', label: 'Si', key: 'J' }, { pitch: 'C5', label: 'Do', key: 'K' },
];

@Component({
  selector: 'app-studio',
  templateUrl: './studio.html',
  styleUrl: './studio.scss',
  imports: [RouterLink, MelButtonComponent, SectionLabelComponent, KnobComponent,
    InstrumentEngravingComponent, StudioGridComponent, StudioVisualizerComponent],
  providers: [StudioStateService],
})
export class StudioPage implements OnInit {
  readonly state = inject(StudioStateService);
  readonly audio = inject(AudioEngineService);
  readonly sequencer = inject(SequencerService);
  private readonly compositions = inject(CompositionService);
  private readonly exporter = inject(WavExportService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  readonly instruments = Object.values(INSTRUMENTS);
  readonly moods = MOODS;
  readonly durations = DURATIONS;
  readonly defaultTitle = DEFAULT_TITLE;
  readonly colors = [
    { hex: '#702D3D', name: 'Bordeaux' }, { hex: '#E8A47C', name: 'Abricot' },
    { hex: '#D9A5A9', name: 'Rose poudré' }, { hex: '#858B60', name: 'Olive' },
    { hex: '#382822', name: 'Chocolat' },
  ];
  readonly keys = keys;
  readonly sharps = [
    { pitch: 'C#4', after: 1 }, { pitch: 'D#4', after: 2 }, { pitch: 'F#4', after: 4 },
    { pitch: 'G#4', after: 5 }, { pitch: 'A#4', after: 6 },
  ];

  readonly id = signal<string | null>(null);
  readonly scenes = signal<Scene[]>([]);
  readonly loading = signal(true);
  readonly loadError = signal('');
  readonly savingAction = signal<'stay' | 'finish' | null>(null);
  readonly saving = computed(() => this.savingAction() !== null);
  readonly notice = signal('');
  readonly error = signal('');
  readonly litKey = signal<string | null>(null);
  readonly secondGrid = signal(false);
  readonly offset = computed(() => {
    if (!this.state.hasSecondGrid()) return 0;
    const second = this.sequencer.isPlaying() ? this.sequencer.currentStep() >= GRID_STEPS : this.secondGrid();
    return second ? GRID_STEPS : 0;
  });
  readonly loop = signal(false);
  readonly startingPlayback = signal(false);
  readonly tuning = signal(false);
  private tuningRequest = 0;

  readonly exporting = signal(false);
  readonly progress = signal(0);
  readonly rendered = signal<{ file: File; title: string } | null>(null);
  readonly exportNotice = signal('');
  readonly exportError = signal('');
  readonly exportErrorDetail = signal('');
  readonly uploading = signal(false);
  readonly targetScene = signal('');

  private resumePlayback = false;
  private previewTimer?: ReturnType<typeof setTimeout>;
  private previewVoice?: ReturnType<AudioEngineService['playNote']>;
  private previewGeneration = 0;
  private revision = 0;

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.sequencer.stop();
      this.resetPreview();
    });
  }

  ngOnInit(): void {
    const navigation = this.router.currentNavigation() ?? this.router.lastSuccessfulNavigation();
    const justSaved = navigation?.extras.state?.['studioSaved'] === true;
    this.route.queryParamMap.pipe(
      map((params) => params.get('instrument')),
      distinctUntilChanged(),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe((key) => {
      if (!key || !Object.hasOwn(INSTRUMENTS, key)) return;
      const instrument = key as CompositionInstrument;
      this.state.activeInstrument.set(instrument);
      if (!this.loading()) void this.tune(instrument);
    });
    this.route.paramMap.pipe(
      map((params) => params.get('id')),
      distinctUntilChanged(),
      tap(() => {
        this.revision++;
        this.state.load();
        this.resetPlayback();
        this.resetPreview();
        this.savingAction.set(null);
        this.loading.set(true);
        this.loadError.set('');
        this.notice.set('');
        this.error.set('');
        this.secondGrid.set(false);
        this.scenes.set([]);
        this.id.set(null);
        this.rendered.set(null);
        this.exporting.set(false);
        this.uploading.set(false);
        this.exportNotice.set('');
        this.exportError.set('');
        this.exportErrorDetail.set('');
        this.targetScene.set('');
      }),
      switchMap((id) => id ? this.compositions.getComposition(id).pipe(
        catchError((error: unknown) => {
          this.loadError.set(error instanceof HttpErrorResponse && error.status === 404
            ? 'Composition introuvable.' : 'Impossible de charger cette composition.');
          return of(null);
        }),
      ) : of(null)),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe((composition) => {
      this.state.load(composition ?? undefined);
      if (composition) {
        this.id.set(composition._id);
        this.scenes.set(composition.scenes);
        if (justSaved && this.revision === 1) this.notice.set('Mélodie enregistrée');
      }
      this.loading.set(false);
      if (!this.loadError()) void this.preloadStudio(this.revision);
    });
  }

  hasUnsavedChanges(): boolean {
    return this.state.isDirty();
  }

  @HostListener('window:beforeunload', ['$event'])
  warnBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.hasUnsavedChanges()) event.preventDefault();
  }

  async save(action: 'stay' | 'finish' = 'stay'): Promise<void> {
    if (this.saving() || this.loading() || this.uploading()) return;
    this.savingAction.set(action);
    this.error.set('');
    this.notice.set('');
    const payload = this.state.payload();
    const id = this.id();
    const revision = this.revision;

    try {
      const request = id ? this.compositions.update(id, payload) : this.compositions.createComposition(payload);
      const saved = await firstValueFrom(request.pipe(takeUntilDestroyed(this.destroyRef)));
      if (!this.isCurrent(revision)) return;
      this.id.set(saved._id);
      this.scenes.set(saved.scenes);
      this.state.markSaved(payload);
      this.state.title.set(payload.title);
      this.notice.set('Mélodie enregistrée');

      if (action === 'finish') {
        const navigated = await this.router.navigate(['/compositions'], {
          replaceUrl: true, info: { savedCompositionTitle: saved.title },
        }).catch(() => false);
        if (!navigated && this.isCurrent(revision)) {
          this.error.set('La mélodie est enregistrée, mais vos créations n’ont pas pu être ouvertes.');
        }
      } else if (!this.route.snapshot.paramMap.has('id')) {
        const navigated = await this.router.navigate(['/studio', saved._id], {
          replaceUrl: true, queryParamsHandling: 'preserve', state: { studioSaved: true },
        }).catch(() => false);
        if (!navigated && this.isCurrent(revision)) {
          this.error.set('La mélodie est enregistrée, mais son adresse n’a pas pu être ouverte.');
        }
      }
    } catch (error) {
      if (this.isCurrent(revision)) {
        this.error.set(this.saveError(error));
      }
    } finally {
      if (this.isCurrent(revision)) this.savingAction.set(null);
    }
  }

  private saveError(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      switch (error.status) {
        case 400:
          return typeof error.error?.message === 'string' && error.error.message !== 'Invalid identifier.'
            ? error.error.message
            : 'Impossible d’enregistrer : vérifiez les champs de la mélodie.';
        case 401:
          return 'Votre session a expiré. Reconnectez-vous pour enregistrer.';
        case 404:
          return 'Composition introuvable. Elle a peut-être été supprimée.';
        case 0:
          return 'Connexion au serveur impossible. Réessayez.';
        default:
          if (error.status >= 500) return 'Le serveur n’a pas pu enregistrer la mélodie. Réessayez dans un instant.';
      }
    }
    return 'Impossible d’enregistrer la mélodie. Réessayez.';
  }

  selectInstrument(instrument: CompositionInstrument): void {
    this.state.activeInstrument.set(instrument);
    void this.tune(instrument);
    void this.preview('C4');
  }

  toggleNote(position: { pitch: string; step: number }): void {
    this.error.set('');
    this.notice.set('');
    const result = this.state.toggleNote(position.pitch, position.step);
    if (typeof result === 'string') {
      this.error.set(result);
      return;
    }
    this.resetPlayback();
    if (result) void this.preview(result.pitch, result.duration * stepDuration(this.state.tempo()));
  }

  setDuration(value: string): void {
    const duration = this.durations.find((entry) => String(entry.value) === value);
    if (duration) this.state.duration.set(duration.value);
  }

  setTempo(tempo: number): void {
    this.state.tempo.set(tempo);
    this.resetPlayback();
  }

  setLoop(loop: boolean): void {
    this.loop.set(loop);
    this.resetPlayback();
  }

  undo(): void {
    this.state.undo();
    this.resetPlayback();
  }

  clear(): void {
    if (!this.state.notes().length || !confirm('Effacer toutes les notes de cette mélodie ?')) return;
    this.state.clear();
    this.resetPlayback();
  }

  async play(restart = false): Promise<void> {
    if (this.startingPlayback() || !this.state.notes().length) return;
    if (!restart && this.sequencer.isPlaying()) {
      this.sequencer.pause();
      return;
    }

    this.error.set('');
    this.startingPlayback.set(true);
    const revision = this.revision;
    try {
      if (this.resumePlayback && !restart) {
        await this.sequencer.play();
      } else {
        await this.sequencer.play(this.state.notes(), this.state.tempo(), {
          loop: this.loop(), stepCount: this.state.stepCount(),
        });
        if (this.isCurrent(revision)) this.resumePlayback = true;
      }
    } catch {
      if (this.isCurrent(revision)) this.error.set('Impossible de démarrer la lecture audio.');
    } finally {
      if (this.isCurrent(revision)) this.startingPlayback.set(false);
    }
  }

  async preview(pitch: string, duration = 0.26): Promise<void> {
    this.resetPreview();
    const generation = this.previewGeneration;
    this.litKey.set(pitch);
    this.previewTimer = setTimeout(() => this.litKey.set(null), 230);
    try {
      await this.audio.unlock();
      if (generation === this.previewGeneration) {
        this.previewVoice = this.audio.playNote(this.state.activeInstrument(), pitch, duration);
      }
    } catch {
      if (generation === this.previewGeneration) this.error.set('Impossible d’activer le son.');
    }
  }

  @HostListener('window:keydown', ['$event'])
  onKey(event: KeyboardEvent): void {
    if (this.loading() || this.loadError() || event.defaultPrevented || event.repeat ||
      event.altKey || event.ctrlKey || event.metaKey ||
      (event.target instanceof HTMLElement && (event.target.isContentEditable ||
        event.target.closest('input, textarea, select, [role="textbox"]')))) return;
    const key = this.keys.find((entry) => entry.key === event.key.toUpperCase());
    if (key) {
      event.preventDefault();
      void this.preview(key.pitch);
    }
  }

  async exportAudio(): Promise<void> {
    if (!this.id() || this.exporting() || this.uploading() || !this.state.notes().length) return;
    this.exportNotice.set('');
    this.exportError.set('');
    this.exportErrorDetail.set('');
    this.rendered.set(null);
    this.progress.set(0);
    this.exporting.set(true);
    const revision = this.revision;
    const title = this.state.payload().title;

    try {
      const file = await this.exporter.render(
        this.state.notes(), this.state.tempo(), this.audio.volume(), this.audio.reverbMix(), title,
        (progress) => { if (this.isCurrent(revision)) this.progress.set(progress); },
      );
      if (!this.isCurrent(revision)) return;
      this.rendered.set({ file, title });
      this.exportNotice.set('Votre mélodie est prête');
    } catch (error) {
      console.error('Échec de l’export WAV', error);
      if (this.isCurrent(revision)) {
        this.exportError.set('Impossible de générer le fichier WAV.');
        const detail = error instanceof Error || error instanceof DOMException
          ? `${error.name}: ${error.message}` : String(error);
        this.exportErrorDetail.set(detail.replace(/\s+/g, ' ').slice(0, 180));
      }
    } finally {
      if (this.isCurrent(revision)) this.exporting.set(false);
    }
  }

  download(): void {
    const rendered = this.rendered();
    if (!rendered) return;
    const url = URL.createObjectURL(rendered.file);
    const link = document.createElement('a');
    link.href = url;
    link.download = rendered.file.name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async attachAudio(): Promise<void> {
    const id = this.id();
    const rendered = this.rendered();
    let sceneId = this.targetScene();
    if (!id || !rendered || !sceneId || this.uploading() || this.saving()) return;
    const scene = this.scenes().find((item) => item._id === sceneId);
    if (scene?.audio && !confirm('Remplacer le brouillon audio de cette scène ?')) return;

    this.uploading.set(true);
    this.exportNotice.set('');
    this.exportError.set('');
    this.exportErrorDetail.set('');
    const revision = this.revision;
    try {
      if (sceneId === 'new') {
        const updated = await firstValueFrom(this.compositions.addScene(id, {
          title: rendered.title, description: '', emotion: this.state.mood() ?? 'sérénité',
          color: this.state.coverColor(), instruments: this.state.instrumentsUsed().map((key) => INSTRUMENTS[key].name),
          musicalNotes: '',
        }).pipe(takeUntilDestroyed(this.destroyRef)));
        if (!this.isCurrent(revision)) return;
        this.scenes.set(updated.scenes);
        const created = updated.scenes.at(-1);
        if (!created) throw new Error('Scène introuvable');
        sceneId = created._id;
        this.targetScene.set(sceneId);
      }
      const updated = await firstValueFrom(this.compositions.uploadSceneAudio(id, sceneId, rendered.file)
        .pipe(takeUntilDestroyed(this.destroyRef)));
      if (!this.isCurrent(revision)) return;
      this.scenes.set(updated.scenes);
      this.exportNotice.set('La mélodie a été ajoutée à vos souvenirs.');
    } catch {
      if (this.isCurrent(revision)) this.exportError.set('Impossible d’ajouter le fichier audio à cette scène.');
    } finally {
      if (this.isCurrent(revision)) this.uploading.set(false);
    }
  }

  private async preloadStudio(revision: number): Promise<void> {
    const active = this.state.activeInstrument();
    await this.tune(active);
    for (const { id } of this.instruments) {
      if (!this.isCurrent(revision)) return;
      if (id !== active) await this.audio.preloadInstruments([id]);
    }
  }

  private async tune(instrument: CompositionInstrument): Promise<void> {
    const request = ++this.tuningRequest;
    const revision = this.revision;
    this.tuning.set(true);
    await this.audio.preloadInstruments([instrument]);
    if (request === this.tuningRequest && this.isCurrent(revision)) this.tuning.set(false);
  }

  private isCurrent(revision: number): boolean {
    return !this.destroyRef.destroyed && revision === this.revision;
  }

  private resetPlayback(): void {
    this.sequencer.stop();
    this.resumePlayback = false;
    this.startingPlayback.set(false);
  }

  private resetPreview(): void {
    this.previewGeneration++;
    clearTimeout(this.previewTimer);
    this.previewVoice?.stop();
    this.previewVoice = undefined;
    this.litKey.set(null);
  }
}
