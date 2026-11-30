import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CompositionService } from '../services/composition.service';
import { AuthService } from './auth.service';
import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  it('adds the bearer token to API requests', () => {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: AuthService,
          useValue: { getToken: () => 'jwt-token' },
        },
        CompositionService,
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });

    const service = TestBed.inject(CompositionService);
    const httpTesting = TestBed.inject(HttpTestingController);

    service.getPage().subscribe();
    const request = httpTesting.expectOne('/api/compositions?page=1&limit=9');
    expect(request.request.headers.get('Authorization')).toBe('Bearer jwt-token');
    request.flush({ docs: [], totalDocs: 0, page: 1, totalPages: 1, hasPrevPage: false, hasNextPage: false });

    httpTesting.verify();
  });
});
