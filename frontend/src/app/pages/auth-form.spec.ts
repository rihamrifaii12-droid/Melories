import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { vi } from 'vitest';
import { authGuard } from '../auth/auth.guard';
import { AuthService } from '../auth/auth.service';
import { LoginPage } from './login/login';
import { RegisterPage } from './register/register';

@Component({ template: '<h1>Mes créations</h1>' })
class CompositionsExample {}

@Component({ template: '<h1>Accueil</h1>' })
class HomeExample {}

@Component({ template: '<h1>Studio privé</h1>' })
class StudioExample {}

describe('Formulaires d’authentification', () => {
  const user = { _id: 'user-a', firstName: 'Riham', lastName: 'Rifai', email: 'riham@example.com' };
  const credentials = { email: user.email, password: 'melodie42' };
  let harness: RouterTestingHarness;
  let http: HttpTestingController;

  beforeEach(async () => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([
          { path: 'login', component: LoginPage },
          { path: 'register', component: RegisterPage },
          { path: '', component: HomeExample },
          { path: 'studio', component: StudioExample, canActivate: [authGuard] },
          { path: 'compositions', component: CompositionsExample, canActivate: [authGuard] },
        ]),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  function element<T extends HTMLElement>(selector: string): T {
    return harness.routeNativeElement!.querySelector<T>(selector)!;
  }

  function type(field: string, value: string, blur = false): void {
    const input = element<HTMLInputElement>(`#${field}`);
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    if (blur) input.dispatchEvent(new Event('blur'));
    harness.detectChanges();
  }

  function submit(): void {
    element<HTMLButtonElement>('button[type="submit"]').click();
    harness.detectChanges();
  }

  function fillCredentials(): void {
    type('email', credentials.email);
    type('password', credentials.password);
  }

  function fillRegistration(): void {
    fillCredentials();
    type('firstName', user.firstName);
    type('lastName', user.lastName);
    type('confirmPassword', credentials.password);
  }

  it('affiche les erreurs de connexion au toucher puis à la soumission', async () => {
    await harness.navigateByUrl('/login', LoginPage);
    expect(element('#email-error')).toBeNull();
    type('email', 'invalid', true);
    expect(element('#email-error').textContent.trim()).toBe("Cette adresse e-mail n'est pas valide.");
    expect(element('#email').getAttribute('aria-invalid')).toBe('true');
    type('email', '');
    expect(element('#email-error').textContent.trim()).toBe('Veuillez saisir votre adresse e-mail.');
    expect(element('#password-error')).toBeNull();
    submit();
    expect(element('#password-error').textContent.trim()).toBe('Veuillez saisir votre mot de passe.');
    http.expectNone('/api/auth/login');
  });

  it('affiche tous les champs requis à la soumission de l’inscription', async () => {
    await harness.navigateByUrl('/register', RegisterPage);
    submit();
    expect(element('#firstName-error').textContent.trim()).toBe('Ce champ est obligatoire.');
    expect(element('#lastName-error').textContent.trim()).toBe('Ce champ est obligatoire.');
    expect(element('#email-error').textContent.trim()).toBe('Veuillez saisir votre adresse e-mail.');
    expect(element('#password-error').textContent.trim()).toBe('Le mot de passe doit contenir au moins 8 caractères.');
    expect(element('#confirmPassword-error').textContent.trim()).toBe('Veuillez confirmer votre mot de passe.');
    type('email', 'adresse-invalide');
    expect(element('#email-error').textContent.trim()).toBe("Cette adresse e-mail n'est pas valide.");
    http.expectNone('/api/auth/register');
  });

  it('vérifie la composition et la confirmation, et actualise la robustesse', async () => {
    await harness.navigateByUrl('/register', RegisterPage);
    type('password', 'melodies', true);
    expect(element('#password-error').textContent.trim()).toBe('Le mot de passe doit contenir au moins une lettre et un chiffre.');
    expect(element('#password-strength').getAttribute('data-strength')).toBe('faible');
    type('password', credentials.password);
    expect(element('#password-error')).toBeNull();
    expect(element('#password-strength').getAttribute('data-strength')).toBe('moyen');
    type('confirmPassword', 'autre42', true);
    expect(element('#confirmPassword-error').textContent.trim()).toBe('Les mots de passe ne correspondent pas.');
    type('confirmPassword', credentials.password);
    expect(element('#confirmPassword-error')).toBeNull();
    type('password', 'LongueMelodie42!');
    expect(element('#password-strength').getAttribute('data-strength')).toBe('fort');
  });

  it.each(['/login', '/register'])('permet d’afficher et de masquer le mot de passe sur %s', async (url) => {
    await harness.navigateByUrl(url);
    const password = element<HTMLInputElement>('#password');
    const toggle = element<HTMLButtonElement>('[aria-label="Afficher le mot de passe"]');
    expect(password.type).toBe('password');
    toggle.click();
    harness.detectChanges();
    expect(password.type).toBe('text');
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    toggle.click();
    harness.detectChanges();
    expect(password.type).toBe('password');
  });

  it('affiche un message unique pour le 401 et le retire à la modification', async () => {
    await harness.navigateByUrl('/login', LoginPage);
    fillCredentials();
    submit();
    expect(element<HTMLButtonElement>('button[type="submit"]').disabled).toBe(true);
    http.expectOne('/api/auth/login').flush({ message: 'Un détail ignoré' }, { status: 401, statusText: 'Unauthorized' });
    harness.detectChanges();
    expect(element('[role="alert"] span:last-child').textContent.trim()).toBe('Adresse e-mail ou mot de passe incorrect.');
    expect(element<HTMLButtonElement>('button[type="submit"]').disabled).toBe(false);
    type('email', 'nouvelle@example.com');
    expect(element('[role="alert"]')).toBeNull();
  });

  it('affiche le lien de connexion après un conflit d’inscription', async () => {
    await harness.navigateByUrl('/register', RegisterPage);
    fillRegistration();
    submit();
    http.expectOne('/api/auth/register').flush({}, { status: 409, statusText: 'Conflict' });
    harness.detectChanges();
    const alert = element('[role="alert"]');
    expect(alert.textContent.replace(/\s+/g, ' ')).toContain('Cette adresse e-mail est déjà utilisée. Voulez-vous vous connecter ?');
    expect(alert.querySelector('a')?.getAttribute('href')).toBe('/login');
    expect(element<HTMLButtonElement>('button[type="submit"]').disabled).toBe(false);
    type('firstName', 'Lina');
    expect(element('[role="alert"]')).toBeNull();
  });

  it.each([
    [400, 'Bad Request', 'Veuillez saisir votre adresse e-mail.'],
    [503, 'Service Unavailable', 'Le serveur est indisponible. Réessayez dans un instant.'],
  ])('affiche le message correspondant au statut %s', async (status, statusText, message) => {
    await harness.navigateByUrl('/login', LoginPage);
    fillCredentials();
    submit();
    http.expectOne('/api/auth/login').flush({ message: 'Veuillez saisir votre adresse e-mail.' }, { status, statusText });
    harness.detectChanges();
    expect(element('[role="alert"] span:last-child').textContent.trim()).toBe(message);
    expect(element<HTMLButtonElement>('button[type="submit"]').disabled).toBe(false);
  });

  it('signale une erreur réseau et réactive le bouton', async () => {
    await harness.navigateByUrl('/login', LoginPage);
    fillCredentials();
    submit();
    http.expectOne('/api/auth/login').error(new ProgressEvent('error'));
    harness.detectChanges();
    expect(element('[role="alert"]').textContent).toContain('Le serveur est indisponible. Réessayez dans un instant.');
    expect(element<HTMLButtonElement>('button[type="submit"]').disabled).toBe(false);
  });

  it.each(['/login', '/register'])('enregistre la session et franchit le garde après %s', async (url) => {
    await harness.navigateByUrl(url);
    const auth = TestBed.inject(AuthService);
    expect(auth.isAuthenticated()).toBe(false);
    if (url === '/register') fillRegistration();
    else fillCredentials();
    submit();
    const request = http.expectOne('/api/auth' + url);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(url === '/register'
      ? { ...credentials, firstName: user.firstName, lastName: user.lastName }
      : credentials);
    request.flush({ token: 'session-test', user }, url === '/register'
      ? { status: 201, statusText: 'Created' }
      : { status: 200, statusText: 'OK' });
    await harness.fixture.whenStable();

    expect(localStorage.getItem('movelody_token')).toBe('session-test');
    expect(auth.currentUser()).toEqual(user);
    expect(auth.isAuthenticated()).toBe(true);
    expect(TestBed.inject(Router).url).toBe('/');
    expect(element('h1').textContent).toBe('Accueil');
    await harness.navigateByUrl('/compositions', CompositionsExample);
    expect(element('h1').textContent).toBe('Mes créations');
  });

  it.each(['/login', '/register'])('conserve et respecte le retour vers le studio après %s', async (authPage) => {
    const destination = '/studio?instrument=oud#grille';
    await harness.navigateByUrl(destination, LoginPage);
    const router = TestBed.inject(Router);
    expect(router.parseUrl(router.url).queryParams['returnUrl']).toBe(destination);
    expect(harness.routeNativeElement?.textContent).toContain('Connectez-vous pour composer votre mélodie.');

    if (authPage === '/register') {
      const register = element('a[href^="/register"]');
      expect(router.parseUrl(register.getAttribute('href')!).queryParams['returnUrl']).toBe(destination);
      await harness.navigateByUrl(register.getAttribute('href')!, RegisterPage);
      fillRegistration();
    } else {
      fillCredentials();
    }

    submit();
    http.expectOne('/api/auth' + authPage).flush({ token: 'session-test', user });
    await harness.fixture.whenStable();
    expect(router.url).toBe(destination);
    expect(element('h1').textContent).toBe('Studio privé');
  });

  it.each(['https://exemple.net', '//exemple.net', '/%2fexemple.net'])('revient à l’accueil si returnUrl est externe (%s)', async (url) => {
    await harness.navigateByUrl('/login?returnUrl=' + encodeURIComponent(url), LoginPage);
    fillCredentials();
    submit();
    http.expectOne('/api/auth/login').flush({ token: 'session-test', user });
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/');
  });

  it('signale une navigation annulée et réactive le bouton', async () => {
    await harness.navigateByUrl('/login', LoginPage);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(false);
    fillCredentials();
    submit();
    http.expectOne('/api/auth/login').flush({ token: 'session-test', user });
    await navigate.mock.results[0].value;
    await harness.fixture.whenStable();
    harness.detectChanges();

    expect(navigate).toHaveBeenCalledWith(['/']);
    expect(element('[role="alert"]').textContent).toContain('Impossible d’ouvrir l’accueil.');
    expect(element<HTMLButtonElement>('button[type="submit"]').disabled).toBe(false);
  });
});
