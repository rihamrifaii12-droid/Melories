import { computed, inject, Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, Observable, tap, throwError } from 'rxjs';
import {
  AuthResponse,
  LoginData,
  RegisterData,
  User,
} from './auth.model';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly storageKey = 'movelody_token';
  private readonly userState = signal<User | null>(null);
  private readonly token = signal(localStorage.getItem(this.storageKey));

  readonly currentUser = this.userState.asReadonly();
  readonly isAuthenticated = computed(() => Boolean(this.token()));

  constructor() {
    if (this.token()) {
      queueMicrotask(() => {
        if (!this.token()) return;
        this.loadCurrentUser().subscribe({
          error: () => this.clearSession(),
        });
      });
    }
  }

  register(data: RegisterData): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>('/api/auth/register', data)
      .pipe(tap((response) => this.saveSession(response)));
  }

  login(data: LoginData): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>('/api/auth/login', data)
      .pipe(tap((response) => this.saveSession(response)));
  }

  loadCurrentUser(): Observable<{ user: User }> {
    return this.http.get<{ user: User }>('/api/auth/me').pipe(
      tap(({ user }) => this.userState.set(user)),
      catchError((error) => throwError(() => error)),
    );
  }

  logout(): void {
    this.clearSession();
  }

  getToken(): string | null {
    return this.token();
  }

  private saveSession(response: AuthResponse): void {
    localStorage.setItem(this.storageKey, response.token);
    this.token.set(response.token);
    this.userState.set(response.user);
  }

  private clearSession(): void {
    this.token.set(null);
    localStorage.removeItem(this.storageKey);
    this.userState.set(null);
  }
}
