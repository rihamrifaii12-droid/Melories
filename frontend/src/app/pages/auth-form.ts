import { HttpErrorResponse } from '@angular/common/http';
import { computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize, map, Observable, switchMap } from 'rxjs';
import { AuthResponse } from '../auth/auth.model';
import { internalReturnUrl } from '../auth/return-url';

export const emailValidators = [
  Validators.required,
  Validators.email,
  Validators.pattern(/^[^\s@]+@[^\s@]+\.[^\s@]+$/),
];

const navigationError = 'Impossible d’ouvrir l’accueil. Réessayez dans un instant.';

export function createAuthFormSubmission(form: AbstractControl, action: 'login' | 'register') {
  const router = inject(Router);
  const route = inject(ActivatedRoute);
  const returnUrl = toSignal(route.queryParamMap.pipe(map((params) => internalReturnUrl(params.get('returnUrl')))), {
    initialValue: internalReturnUrl(route.snapshot.queryParamMap.get('returnUrl')),
  });
  const studioReturn = computed(() => /^\/studio(?:[/?#;]|$)/.test(returnUrl() ?? ''));
  const submitting = signal(false);
  const errorMessage = signal('');
  const emailConflict = signal(false);

  form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
    errorMessage.set('');
    emailConflict.set(false);
  });

  function submit(request: () => Observable<AuthResponse>): void {
    if (submitting()) return;
    if (form.invalid) {
      form.markAllAsTouched();
      return;
    }

    errorMessage.set('');
    emailConflict.set(false);
    submitting.set(true);
    request().pipe(
      switchMap(() => {
        const destination = returnUrl();
        return (destination ? router.navigateByUrl(destination) : router.navigate(['/'])).catch(() => false);
      }),
      finalize(() => submitting.set(false)),
    ).subscribe({
      next: (navigated) => {
        if (!navigated) errorMessage.set(navigationError);
      },
      error: (error: unknown) => {
        if (error instanceof HttpErrorResponse) {
          if (error.status === 409 && action === 'register') {
            emailConflict.set(true);
            return;
          }
          if (error.status === 401 && action === 'login') {
            errorMessage.set('Adresse e-mail ou mot de passe incorrect.');
            return;
          }
          if (error.status === 400 && typeof error.error?.message === 'string') {
            errorMessage.set(error.error.message);
            return;
          }
          if (error.status === 0 || error.status >= 500) {
            errorMessage.set('Le serveur est indisponible. Réessayez dans un instant.');
            return;
          }
        }
        errorMessage.set('Une erreur est survenue. Réessayez dans un instant.');
      },
    });
  }

  return { submitting, errorMessage, emailConflict, returnUrl, studioReturn, submit };
}
