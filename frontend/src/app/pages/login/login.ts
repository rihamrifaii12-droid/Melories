import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../auth/auth.service';
import { MelButtonComponent } from '../../ui/button/button';
import { LogoComponent } from '../../ui/logo/logo';
import { RevealDirective } from '../../ui/reveal/reveal';
import { SectionLabelComponent } from '../../ui/section-label/section-label';
import { createAuthFormSubmission, emailValidators } from '../auth-form';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink, MelButtonComponent, LogoComponent, RevealDirective, SectionLabelComponent],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class LoginPage {
  private readonly authService = inject(AuthService);
  private readonly formBuilder = inject(FormBuilder);

  readonly passwordVisible = signal(false);
  readonly form = this.formBuilder.nonNullable.group({
    email: ['', emailValidators],
    password: ['', Validators.required],
  });
  readonly submission = createAuthFormSubmission(this.form, 'login');

  login(): void {
    this.submission.submit(() => this.authService.login(this.form.getRawValue()));
  }
}
