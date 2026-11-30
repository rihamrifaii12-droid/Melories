import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { vi } from 'vitest';
import { routes } from '../../app.routes';
import { AuthService } from '../../auth/auth.service';
import { User } from '../../auth/auth.model';
import { CreditsPage } from '../credits/credits';
import { InstrumentsPage } from '../instruments/instruments';
import { HomePage } from './home';

describe('Pages publiques de Melories', () => {
  const loggedIn = signal(false);
  const currentUser = signal<User | null>(null);
  const user = { _id: 'user-a', firstName: 'Lina', lastName: 'Test', email: 'lina@example.com' };

  beforeEach(() => {
    loggedIn.set(false);
    currentUser.set(null);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(), provideHttpClientTesting(), provideRouter(routes),
        { provide: AuthService, useValue: { isAuthenticated: loggedIn, currentUser } },
      ],
    });
  });
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    vi.useRealTimers();
  });

  it('invite à créer un compte hors connexion et redirige une URL inconnue vers l’accueil', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/adresse-inconnue', HomePage);
    await harness.fixture.whenStable();
    const view = harness.routeNativeElement!;
    expect(view.querySelector('h1')?.textContent).toBe('Chaque souvenir a sa mélodie.');
    expect(view.querySelector('.invitation a')?.getAttribute('href')).toBe('/register');
    expect(view.querySelector('.welcome')).toBeNull();
    expect(view.querySelector('mel-instrument-card a[href="/studio?instrument=oud"]')?.textContent?.trim())
      .toBe('Se connecter pour composer');
    expect(view.querySelector('.latest')).toBeNull();
    TestBed.inject(HttpTestingController).expectNone('/api/compositions?page=1&limit=3');
  });

  it.each([[10, 'Bonjour'], [20, 'Bonsoir']] as const)('personnalise le message à %s h et charge trois mélodies', async (hour, welcome) => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 10, 30, hour));
    loggedIn.set(true);
    currentUser.set(user);
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/', HomePage);
    await harness.fixture.whenStable();
    TestBed.inject(HttpTestingController).expectOne('/api/compositions?page=1&limit=3').flush({
      docs: ['Lettre', 'Jardin', 'Ombre'].map((title, index) => ({ _id: String(index), title })),
      totalDocs: 3, totalPages: 1, page: 1, hasPrevPage: false, hasNextPage: false,
    });
    harness.detectChanges();
    const view = harness.routeNativeElement!;
    expect(view.querySelector('.welcome')?.textContent).toBe(welcome + ', Lina.');
    expect(view.querySelector('.invitation')).toBeNull();
    expect(view.querySelectorAll('mel-record-sleeve')).toHaveLength(3);
    expect(view.querySelector('.latest a')?.getAttribute('href')).toBe('/compositions');
  });

  it('affiche les six mini-claviers et les liens de présélection', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/instruments', InstrumentsPage);
    const cards = harness.routeNativeElement!.querySelectorAll('mel-instrument-card');
    expect(cards).toHaveLength(6);
    for (const card of cards) expect(card.querySelectorAll('.keyboard button')).toHaveLength(5);
    expect(cards[2].querySelector('a')?.getAttribute('href')).toBe('/studio?instrument=oud');
    expect(cards[2].querySelector('a')?.textContent?.trim()).toBe('Se connecter pour composer');
    loggedIn.set(true);
    harness.detectChanges();
    expect(cards[2].querySelector('a')?.textContent?.trim()).toBe('Composer avec cet instrument');
  });

  it('ouvre publiquement les crédits et affiche les sources et licences', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/credits', CreditsPage);
    const view = harness.routeNativeElement!;
    expect(view.querySelector('h1')?.textContent).toBe('Crédits sonores');
    expect(view.querySelector('a[href*="gleitz/midi-js-soundfonts"]')).not.toBeNull();
    expect(view.querySelector('a[href*="/licenses/by/3.0/"]')).not.toBeNull();
    expect(view.querySelector('a[href*="freesound.org/people/hammondman"]')).not.toBeNull();
    expect(view.querySelector('a[href*="publicdomain/zero/1.0/"]')).not.toBeNull();
  });
});
