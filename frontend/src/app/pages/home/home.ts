import { Component, computed, inject } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, map, of, startWith, switchMap } from 'rxjs';
import { INSTRUMENTS } from '../../audio/instruments/registry';
import { PreviewService } from '../../audio/preview.service';
import { AuthService } from '../../auth/auth.service';
import { Composition } from '../../models/composition.model';
import { CompositionService } from '../../services/composition.service';
import { MelButtonComponent } from '../../ui/button/button';
import { InstrumentCardComponent } from '../../ui/instrument-card/instrument-card';
import { LogoComponent } from '../../ui/logo/logo';
import { RecordSleeveComponent } from '../../ui/record-sleeve/record-sleeve';
import { SectionLabelComponent } from '../../ui/section-label/section-label';
import { AlbumCoverComponent } from './album-cover';

@Component({
  selector: 'app-home',
  imports: [RouterLink, MelButtonComponent, InstrumentCardComponent, RecordSleeveComponent,
    AlbumCoverComponent, LogoComponent, SectionLabelComponent],
  providers: [PreviewService],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class HomePage {
  private readonly auth = inject(AuthService);
  private readonly compositions = inject(CompositionService);
  readonly preview = inject(PreviewService);
  readonly loggedIn = this.auth.isAuthenticated;
  readonly instruments = Object.values(INSTRUMENTS);
  private readonly hour = new Date().getHours();
  readonly greeting = computed(() => {
    const name = this.auth.currentUser()?.firstName;
    return name ? `${this.hour >= 18 || this.hour < 5 ? 'Bonsoir' : 'Bonjour'}, ${name}.` : '';
  });

  readonly latest = toSignal(toObservable(this.loggedIn).pipe(switchMap((loggedIn) => {
    if (!loggedIn) return of({ docs: [], loading: false, error: false });
    return this.compositions.getPage(1, 3).pipe(
      map(({ docs }) => ({ docs, loading: false, error: false })),
      startWith({ docs: [], loading: true, error: false }),
      catchError(() => of({ docs: [], loading: false, error: true })),
    );
  })), { initialValue: { docs: [], loading: false, error: false } });

  listen(composition: Composition): void {
    void this.preview.play(composition._id, composition.notes ?? [], composition.tempo ?? 96);
  }
}
