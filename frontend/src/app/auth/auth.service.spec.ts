import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let httpTesting: HttpTestingController;

  const response = {
    token: 'jwt-token',
    user: {
      _id: 'user-a',
      firstName: 'Riham',
      lastName: 'Rifai',
      email: 'riham@example.com',
    },
  };

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        AuthService,
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    service = TestBed.inject(AuthService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
    localStorage.clear();
  });

  it('logs in and stores the JWT and current user', () => {
    service
      .login({ email: 'riham@example.com', password: 'password' })
      .subscribe();

    const request = httpTesting.expectOne('/api/auth/login');
    expect(request.request.method).toBe('POST');
    request.flush(response);

    expect(service.getToken()).toBe('jwt-token');
    expect(localStorage.getItem('movelody_token')).toBe('jwt-token');
    expect(service.currentUser()?.firstName).toBe('Riham');
  });

  it('registers and authenticates the new user', () => {
    service
      .register({
        firstName: 'Riham',
        lastName: 'Rifai',
        email: 'riham@example.com',
        password: 'password',
      })
      .subscribe();

    const request = httpTesting.expectOne('/api/auth/register');
    expect(request.request.method).toBe('POST');
    request.flush(response);

    expect(service.isAuthenticated()).toBe(true);
  });

  it('clears the token and user on logout', () => {
    service
      .login({ email: 'riham@example.com', password: 'password' })
      .subscribe();
    httpTesting.expectOne('/api/auth/login').flush(response);

    service.logout();

    expect(service.getToken()).toBeNull();
    expect(service.currentUser()).toBeNull();
    expect(localStorage.getItem('movelody_token')).toBeNull();
  });
});
