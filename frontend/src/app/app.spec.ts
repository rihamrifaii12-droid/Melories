import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { App } from './app';

@Component({ template: '' })
class TestPage {}

describe('App', () => {
  let fixture: ComponentFixture<App>;
  let nav: HTMLElement;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideHttpClient(), provideHttpClientTesting(),
        provideRouter([
          { path: '', component: TestPage },
          { path: 'login', component: TestPage },
          { path: 'register', component: TestPage },
        ]),
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    nav = fixture.nativeElement.querySelector('nav');
  });

  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    localStorage.clear();
  });

  async function login(): Promise<void> {
    fixture.componentInstance.auth.login({ email: 'lina@example.com', password: 'test-password' }).subscribe();
    TestBed.inject(HttpTestingController).expectOne('/api/auth/login').flush({
      token: 'test-token', user: { firstName: 'Lina' },
    });
    await fixture.whenStable();
  }

  it('crée l’application avec le logo Melories et les deux actions invitées', () => {
    expect(fixture.componentInstance).toBeTruthy();
    expect(nav.textContent).toContain('Melories');
    expect(nav.querySelector('.nav-brand')?.getAttribute('href')).toBe('/');
    expect(nav.querySelector('.nav-links, .menu-toggle')).toBeNull();
    expect(nav.querySelector('[href="/login"]')?.textContent?.trim()).toBe('Se connecter');
    const register = nav.querySelector('[href="/register"]');
    expect(register?.textContent?.trim()).toBe('Créer un compte');
    expect(register?.getAttribute('data-variant')).toBe('primary');
  });

  it('masque l’action de la page actuelle et garde le retour vers le studio', async () => {
    const router = TestBed.inject(Router);
    const returnUrl = '/studio?instrument=oud';
    await router.navigate(['/login'], { queryParams: { returnUrl } });
    await fixture.whenStable();
    expect(nav.querySelector('a[href^="/login"]')).toBeNull();
    const register = nav.querySelector('a[href^="/register"]')!;
    expect(router.parseUrl(register.getAttribute('href')!).queryParams['returnUrl']).toBe(returnUrl);

    await router.navigateByUrl(register.getAttribute('href')!);
    await fixture.whenStable();
    expect(nav.querySelector('a[href^="/register"]')).toBeNull();
    expect(nav.querySelector('a[href^="/login"]')?.textContent?.trim()).toBe('Se connecter');
  });

  it('affiche la navigation complète dès la connexion et ferme le menu avec Échap', async () => {
    await login();
    const links = Array.from(nav.querySelectorAll('.nav-links a'));
    expect(links.map((link) => link.getAttribute('href'))).toEqual(['/', '/studio', '/instruments', '/compositions']);
    expect(nav.querySelector('.user-name')?.textContent).toBe('Lina');
    expect(nav.querySelector('.nav-guest')).toBeNull();

    const toggle = nav.querySelector<HTMLButtonElement>('.menu-toggle')!;
    toggle.click();
    await fixture.whenStable();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(nav.querySelector('.nav-content')?.classList.contains('open')).toBe(true);

    const focusToggle = vi.spyOn(toggle, 'focus');
    toggle.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await fixture.whenStable();
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(focusToggle).toHaveBeenCalledOnce();
  });

  it('repasse immédiatement aux actions invitées après déconnexion', async () => {
    await login();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    nav.querySelector<HTMLButtonElement>('.nav-account button')!.click();
    await fixture.whenStable();
    expect(fixture.componentInstance.auth.isAuthenticated()).toBe(false);
    expect(nav.querySelector('.nav-links, .user-name, .menu-toggle')).toBeNull();
    expect(nav.querySelector('[href="/login"]')?.textContent?.trim()).toBe('Se connecter');
    expect(nav.querySelector('[href="/register"]')?.textContent?.trim()).toBe('Créer un compte');
    expect(navigate).toHaveBeenCalledWith(['/']);
  });
});
