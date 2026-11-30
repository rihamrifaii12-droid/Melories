import { Component, computed, ElementRef, inject, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, PRIMARY_OUTLET, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { AuthService } from './auth/auth.service';
import { MelButtonComponent } from './ui/button/button';
import { LogoComponent } from './ui/logo/logo';

@Component({
  imports: [RouterLink, RouterLinkActive, RouterOutlet, MelButtonComponent, LogoComponent],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly menuToggle = viewChild('menuToggle', { read: ElementRef });

  private readonly url = toSignal(this.router.events.pipe(
    filter((event): event is NavigationEnd => event instanceof NavigationEnd),
    map((event) => event.urlAfterRedirects),
  ), { initialValue: this.router.url });

  readonly loggedIn = computed(() => this.auth.isAuthenticated());
  readonly authPage = computed(() => {
    const segments = this.router.parseUrl(this.url()).root.children[PRIMARY_OUTLET]?.segments;
    return segments?.length === 1 ? segments[0].path : null;
  });
  readonly menuOpen = signal(false);
  readonly links = [
    { path: '/', label: 'Accueil' },
    { path: '/studio', label: 'Studio' },
    { path: '/instruments', label: 'Instruments' },
    { path: '/compositions', label: 'Mes créations' },
  ];

  closeMenu(event: Event): void {
    if (this.menuOpen()) {
      event.preventDefault();
      this.menuOpen.set(false);
      this.menuToggle()?.nativeElement.focus();
    }
  }

  logout(): void {
    this.menuOpen.set(false);
    this.auth.logout();
    this.router.navigate(['/']);
  }
}
