import { afterNextRender, Component, computed, DestroyRef, ElementRef, inject, Injector, OnInit, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { finalize, Subscription } from 'rxjs';
import { SequencerService } from '../../audio/sequencer.service';
import { Composition, CompositionPage } from '../../models/composition.model';
import { CompositionService } from '../../services/composition.service';
import { MelButtonComponent } from '../../ui/button/button';
import { RecordSleeveComponent } from '../../ui/record-sleeve/record-sleeve';
import { SectionLabelComponent } from '../../ui/section-label/section-label';

@Component({
  selector: 'app-compositions',
  imports: [RouterLink, MelButtonComponent, RecordSleeveComponent, SectionLabelComponent],
  templateUrl: './compositions.html',
  styleUrl: './compositions-editorial.scss',
})
export class CompositionsPage implements OnInit {
  private readonly compositionService = inject(CompositionService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly deleteDialog = viewChild.required<ElementRef<HTMLDialogElement>>('deleteDialog');
  private readonly renameInput = viewChild<ElementRef<HTMLInputElement>>('renameInput');
  readonly sequencer = inject(SequencerService);

  readonly pageSize = 9;
  readonly result = signal<CompositionPage | null>(null);
  readonly compositions = computed(() => this.result()?.docs ?? []);
  readonly loading = signal(false);
  readonly loadError = signal('');
  readonly actionError = signal('');
  readonly savedTitle = signal('');
  readonly requestedPage = signal(1);
  readonly activeId = signal<string | null>(null);
  readonly starting = signal(false);
  readonly editingId = signal<string | null>(null);
  readonly draftTitle = signal('');
  readonly renaming = signal(false);
  readonly deleteTarget = signal<Composition | null>(null);
  readonly deleting = signal(false);
  private pageRequest?: Subscription;
  private playbackRevision = 0;

  constructor() {
    this.destroyRef.onDestroy(() => this.stopPlayback());
  }

  ngOnInit(): void {
    const navigation = this.router.currentNavigation() ?? this.router.lastSuccessfulNavigation();
    const info = navigation?.extras.info;
    if (info && typeof info === 'object' && 'savedCompositionTitle' in info &&
      typeof info.savedCompositionTitle === 'string') {
      this.savedTitle.set(info.savedCompositionTitle);
    }
    this.loadCompositions(1);
  }

  loadCompositions(page: number): void {
    this.pageRequest?.unsubscribe();
    if (page !== this.result()?.page) {
      this.stopPlayback();
      this.cancelRename();
    }
    this.requestedPage.set(page);
    this.loading.set(true);
    this.loadError.set('');
    this.pageRequest = this.compositionService.getPage(page, this.pageSize).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.loading.set(false)),
    ).subscribe({
      next: (result) => this.result.set(result),
      error: () => this.loadError.set('Impossible de charger vos mélodies.'),
    });
  }

  async listen(composition: Composition): Promise<void> {
    const notes = composition.notes;
    if (!notes?.length) return;
    this.actionError.set('');
    const same = this.activeId() === composition._id;
    if (same && this.starting()) {
      this.stopPlayback();
      return;
    }
    if (same && this.sequencer.isPlaying()) {
      this.sequencer.pause();
      return;
    }
    if (!same) {
      this.stopPlayback();
      this.activeId.set(composition._id);
    }

    const revision = ++this.playbackRevision;
    this.starting.set(true);
    try {
      if (same) await this.sequencer.play();
      else await this.sequencer.play(notes, composition.tempo ?? 96, {
        stepCount: notes.some((note) => note.step >= 32) ? 64 : 32,
      });
    } catch {
      if (revision !== this.playbackRevision) return;
      this.stopPlayback();
      this.actionError.set('Impossible de lancer la lecture de cette mélodie.');
    } finally {
      if (revision === this.playbackRevision) this.starting.set(false);
    }
  }

  startRename(composition: Composition): void {
    if (this.renaming()) return;
    this.actionError.set('');
    this.editingId.set(composition._id);
    this.draftTitle.set(composition.title);
    afterNextRender(() => this.renameInput()?.nativeElement.select(), { injector: this.injector });
  }

  cancelRename(): void {
    if (!this.renaming()) this.editingId.set(null);
  }

  rename(event: Event, composition: Composition): void {
    event.preventDefault();
    if (this.renaming() || this.editingId() !== composition._id) return;
    const title = this.draftTitle().trim();
    if (!title) {
      this.actionError.set('Saisissez un titre pour cette mélodie.');
      return;
    }
    if (title === composition.title) {
      this.cancelRename();
      return;
    }

    this.actionError.set('');
    this.renaming.set(true);
    this.compositionService.update(composition._id, { title }).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.renaming.set(false)),
    ).subscribe({
      next: (updated) => {
        this.editingId.set(null);
        this.result.update((page) => page && { ...page, docs: page.docs.map((item) => item._id === updated._id ? updated : item) });
        this.loadCompositions(1);
      },
      error: () => this.actionError.set('Impossible de renommer cette mélodie.'),
    });
  }

  askDelete(composition: Composition): void {
    if (this.deleting()) return;
    this.actionError.set('');
    this.deleteTarget.set(composition);
    this.deleteDialog().nativeElement.showModal();
  }

  cancelDelete(): void {
    if (!this.deleting()) this.deleteDialog().nativeElement.close();
  }

  confirmDelete(): void {
    const target = this.deleteTarget();
    if (!target || this.deleting() || !this.deleteDialog().nativeElement.open) return;
    this.deleting.set(true);
    this.compositionService.delete(target._id).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.deleting.set(false)),
    ).subscribe({
      next: () => {
        this.deleteDialog().nativeElement.close();
        if (this.activeId() === target._id) this.stopPlayback();
        const page = this.result();
        const nextPage = page && page.docs.length === 1 ? Math.max(1, page.page - 1) : page?.page ?? 1;
        this.loadCompositions(nextPage);
      },
      error: () => {
        this.deleteDialog().nativeElement.close();
        this.actionError.set('Impossible de supprimer cette mélodie. Réessayez.');
      },
    });
  }

  private stopPlayback(): void {
    this.playbackRevision++;
    if (this.activeId()) this.sequencer.stop();
    this.activeId.set(null);
    this.starting.set(false);
  }
}
