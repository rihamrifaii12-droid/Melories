import { Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Composition } from '../../models/composition.model';
import { CompositionService } from '../../services/composition.service';
import { MelButtonComponent } from '../../ui/button/button';
import { SectionLabelComponent } from '../../ui/section-label/section-label';
import { SceneCardComponent } from '../../components/scene-card/scene-card';

@Component({
  selector: 'app-composition-detail',
  imports: [ReactiveFormsModule, RouterLink, SceneCardComponent, MelButtonComponent, SectionLabelComponent],
  templateUrl: './composition-detail.html',
  styleUrl: './composition-detail-editorial.scss',
})
export class CompositionDetailPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly compositionService = inject(CompositionService);
  private readonly formBuilder = inject(FormBuilder);

  readonly composition = signal<Composition | null>(null);
  readonly errorMessage = signal('');
  readonly instrumentSuggestions = [
    'Piano', 'Guitare', 'Batterie', 'Basse', 'Synthé',
    'Violon', 'Voix', 'Cordes', 'Percussions',
  ];
  readonly customInstrument = new FormControl('', { nonNullable: true });

  readonly form = this.formBuilder.nonNullable.group({
    title: ['', Validators.required],
    description: [''],
    emotion: ['', Validators.required],
    color: ['#D9A5A9', Validators.required],
    instruments: this.formBuilder.nonNullable.control<string[]>([]),
    musicalNotes: [''],
  });

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) this.loadComposition(id);
  }

  addScene(): void {
    const current = this.composition();
    if (!current || this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.compositionService
      .addScene(current._id, this.form.getRawValue())
      .subscribe({
        next: (composition) => {
          this.composition.set(composition);
          this.form.reset({
            title: '',
            description: '',
            emotion: '',
            color: '#D9A5A9',
            instruments: [],
            musicalNotes: '',
          });
          this.errorMessage.set('');
        },
        error: () => {
          this.errorMessage.set("Impossible d'ajouter la scène.");
        },
      });
  }

  toggleInstrument(instrument: string): void {
    const selected = this.form.controls.instruments.value;
    this.form.controls.instruments.setValue(
      selected.includes(instrument)
        ? selected.filter((item) => item !== instrument)
        : [...selected, instrument],
    );
  }

  addCustomInstrument(): void {
    const instrument = this.customInstrument.value.trim();
    if (!instrument) return;
    const selected = this.form.controls.instruments.value;
    if (!selected.includes(instrument)) {
      this.form.controls.instruments.setValue([...selected, instrument]);
    }
    this.customInstrument.setValue('');
  }

  isInstrumentSelected(instrument: string): boolean {
    return this.form.controls.instruments.value.includes(instrument);
  }

  updateComposition(composition: Composition): void {
    this.composition.set(composition);
    this.errorMessage.set('');
  }

  private loadComposition(id: string): void {
    this.compositionService.getComposition(id).subscribe({
      next: (composition) => {
        this.composition.set(composition);
        this.errorMessage.set('');
      },
      error: () => {
        this.errorMessage.set('Impossible de charger cette composition.');
      },
    });
  }
}
