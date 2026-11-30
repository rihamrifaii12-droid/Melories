import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../auth/auth.service';
import { MelButtonComponent } from '../../ui/button/button';
import { LogoComponent } from '../../ui/logo/logo';
import { RevealDirective } from '../../ui/reveal/reveal';
import { SectionLabelComponent } from '../../ui/section-label/section-label';
import { createAuthFormSubmission, emailValidators } from '../auth-form';

const letter = /\p{L}/u;
const digit = /[0-9]/;

function passwordsMatch(control: AbstractControl): ValidationErrors | null {
  return control.value.password === control.value.confirmPassword
    ? null
    : { passwordsMismatch: true };
}

function passwordComposition(control: AbstractControl<string>): ValidationErrors | null {
  return letter.test(control.value) && digit.test(control.value) ? null : { composition: true };
}

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink, MelButtonComponent, LogoComponent, RevealDirective, SectionLabelComponent],
  templateUrl: './register.html',
  styleUrl: './register.scss',
})
export class RegisterPage {
  private readonly authService = inject(AuthService);
  private readonly formBuilder = inject(FormBuilder);

  readonly passwordVisible = signal(false);
  readonly confirmationVisible = signal(false);
  readonly form = this.formBuilder.nonNullable.group(
    {
      firstName: ['', [Validators.required, Validators.pattern(/\S/)]],
      lastName: ['', [Validators.required, Validators.pattern(/\S/)]],
      email: ['', emailValidators],
      password: ['', [Validators.required, Validators.minLength(8), passwordComposition]],
      confirmPassword: ['', Validators.required],
    },
    { validators: passwordsMatch },
  );
  readonly submission = createAuthFormSubmission(this.form, 'register');

  private readonly password = toSignal(this.form.controls.password.valueChanges, { initialValue: '' });
  readonly strength = computed(() => {
    const password = this.password();
    if (!password) return null;
    if (password.length < 8 || !letter.test(password) || !digit.test(password)) return 'faible';
    if (password.length >= 12 && /[^\p{L}\p{N}\s]/u.test(password)) return 'fort';
    return 'moyen';
  });

  register(): void {
    this.submission.submit(() => {
      const { firstName, lastName, email, password } = this.form.getRawValue();
      return this.authService.register({ firstName, lastName, email, password });
    });
  }
}
