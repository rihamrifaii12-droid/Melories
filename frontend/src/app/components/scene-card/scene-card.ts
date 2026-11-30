import {
  ChangeDetectorRef,
  Component,
  EventEmitter,
  inject,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
} from '@angular/core';
import { FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { Composition, Scene } from '../../models/composition.model';
import { CompositionService } from '../../services/composition.service';

@Component({
  selector: 'app-scene-card',
  imports: [ReactiveFormsModule],
  templateUrl: './scene-card.html',
  styleUrl: './scene-card.scss',
})
export class SceneCardComponent implements OnChanges, OnDestroy {
  @Input({ required: true }) compositionId!: string;
  @Input({ required: true }) scene!: Scene;
  @Output() readonly compositionChange = new EventEmitter<Composition>();

  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly compositionService = inject(CompositionService);
  private readonly formBuilder = inject(FormBuilder);
  private audioUrl?: string;

  readonly instrumentSuggestions = [
    'Piano', 'Guitare', 'Batterie', 'Basse', 'Synthé',
    'Violon', 'Voix', 'Cordes', 'Percussions',
  ];
  readonly customInstrument = new FormControl('', { nonNullable: true });
  readonly editForm = this.formBuilder.nonNullable.group({
    title: ['', Validators.required],
    description: [''],
    emotion: ['', Validators.required],
    color: ['#dda6b5', Validators.required],
    instruments: this.formBuilder.nonNullable.control<string[]>([]),
    musicalNotes: [''],
  });

  editing = false;
  saving = false;
  uploading = false;
  audioLoading = false;
  actionError = '';

  get playableAudioUrl(): string | undefined {
    return this.audioUrl;
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['scene']) {
      if (this.scene.audio) this.loadAudio();
      else this.revokeAudioUrl();
    }
  }

  startEditing(): void {
    this.editForm.reset({
      title: this.scene.title,
      description: this.scene.description || '',
      emotion: this.scene.emotion,
      color: this.scene.color,
      instruments: [...(this.scene.instruments ?? [])],
      musicalNotes: this.scene.musicalNotes || '',
    });
    this.customInstrument.setValue('');
    this.actionError = '';
    this.editing = true;
  }

  cancelEditing(): void {
    this.editing = false;
    this.actionError = '';
  }

  saveScene(): void {
    if (this.editForm.invalid || this.saving) {
      this.editForm.markAllAsTouched();
      return;
    }
    this.saving = true;
    this.compositionService
      .updateScene(this.compositionId, this.scene._id, this.editForm.getRawValue())
      .subscribe({
        next: (composition) => {
          this.compositionChange.emit(composition);
          this.editing = false;
          this.saving = false;
          this.changeDetector.markForCheck();
        },
        error: () => {
          this.actionError = "Impossible d'enregistrer la scène.";
          this.saving = false;
          this.changeDetector.markForCheck();
        },
      });
  }

  deleteScene(): void {
    if (!window.confirm('Supprimer cette scène ?\nCette action est irréversible.')) return;
    this.compositionService.deleteScene(this.compositionId, this.scene._id).subscribe({
      next: (composition) => {
        this.revokeAudioUrl();
        this.compositionChange.emit(composition);
      },
      error: () => {
        this.actionError = 'Impossible de supprimer la scène.';
        this.changeDetector.markForCheck();
      },
    });
  }

  toggleInstrument(instrument: string): void {
    const selected = this.editForm.controls.instruments.value;
    this.editForm.controls.instruments.setValue(
      selected.includes(instrument)
        ? selected.filter((item) => item !== instrument)
        : [...selected, instrument],
    );
  }

  addCustomInstrument(): void {
    const instrument = this.customInstrument.value.trim();
    if (!instrument) return;
    const selected = this.editForm.controls.instruments.value;
    if (!selected.includes(instrument)) {
      this.editForm.controls.instruments.setValue([...selected, instrument]);
    }
    this.customInstrument.setValue('');
  }

  isInstrumentSelected(instrument: string): boolean {
    return this.editForm.controls.instruments.value.includes(instrument);
  }

  onAudioSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    const extension = file.name.split('.').pop()?.toLowerCase();
    const allowedExtensions = ['mp3', 'wav', 'm4a', 'ogg'];
    if (!extension || !allowedExtensions.includes(extension) || (file.type && !file.type.startsWith('audio/'))) {
      this.actionError = 'Format audio non valide. Utilisez MP3, WAV, M4A ou OGG.';
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      this.actionError = 'Fichier trop volumineux. La taille maximale est de 25 Mo.';
      return;
    }

    this.uploading = true;
    this.actionError = '';
    this.compositionService.uploadSceneAudio(this.compositionId, this.scene._id, file).subscribe({
      next: (composition) => {
        this.compositionChange.emit(composition);
        this.uploading = false;
        this.changeDetector.markForCheck();
      },
      error: (error: { status?: number }) => {
        this.actionError = error.status === 413
          ? 'Fichier trop volumineux. La taille maximale est de 25 Mo.'
          : "Impossible d'ajouter ce brouillon audio.";
        this.uploading = false;
        this.changeDetector.markForCheck();
      },
    });
  }

  deleteAudio(): void {
    if (!window.confirm('Supprimer ce brouillon audio ?')) return;
    this.compositionService.deleteSceneAudio(this.compositionId, this.scene._id).subscribe({
      next: (composition) => {
        this.revokeAudioUrl();
        this.compositionChange.emit(composition);
      },
      error: () => {
        this.actionError = "Impossible de supprimer l'audio.";
        this.changeDetector.markForCheck();
      },
    });
  }

  formatSize(size: number): string {
    return size < 1024 * 1024
      ? `${Math.ceil(size / 1024)} Ko`
      : `${(size / 1024 / 1024).toFixed(1)} Mo`;
  }

  ngOnDestroy(): void {
    this.revokeAudioUrl();
  }

  private loadAudio(): void {
    this.audioLoading = true;
    this.compositionService.getSceneAudio(this.compositionId, this.scene._id).subscribe({
      next: (blob) => {
        this.revokeAudioUrl();
        this.audioUrl = URL.createObjectURL(blob);
        this.audioLoading = false;
        this.changeDetector.markForCheck();
      },
      error: () => {
        this.actionError = 'Impossible de charger le brouillon audio.';
        this.audioLoading = false;
        this.changeDetector.markForCheck();
      },
    });
  }

  private revokeAudioUrl(): void {
    if (!this.audioUrl) return;
    URL.revokeObjectURL(this.audioUrl);
    this.audioUrl = undefined;
  }
}
