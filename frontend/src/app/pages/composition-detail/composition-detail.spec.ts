import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { vi } from 'vitest';
import { CompositionDetailPage } from './composition-detail';

describe('CompositionDetailPage', () => {
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    vi.unstubAllGlobals();
  });

  it('affiche la scène et le lecteur après les réponses HTTP sans autre interaction', async () => {
    vi.stubGlobal('URL', class extends URL {
      static override createObjectURL() { return 'blob:melories-test'; }
      static override revokeObjectURL() {}
    });
    TestBed.configureTestingModule({ providers: [
      provideHttpClient(), provideHttpClientTesting(),
      provideRouter([{ path: 'compositions/:id', component: CompositionDetailPage }]),
    ] });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/compositions/song-a', CompositionDetailPage);
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/compositions/song-a').flush({
      _id: 'song-a', title: 'Vinyle', description: '', scenes: [
        { _id: 'scene-a', title: 'Le jardin', color: '#D9A5A9', emotion: 'joie', order: 1,
          audio: { originalName: 'souvenir.wav', mimeType: 'audio/wav', size: 44 } },
      ],
    });
    await harness.fixture.whenStable();
    const view = harness.routeNativeElement!;
    expect(view.querySelector('h1')?.textContent).toBe('Souvenirs de « Vinyle »');
    expect(view.querySelector('a[href="/studio/song-a"]')).not.toBeNull();
    http.expectOne('/api/compositions/song-a/scenes/scene-a/audio')
      .flush(new Blob(['audio'], { type: 'audio/wav' }));
    await harness.fixture.whenStable();
    expect(view.querySelector('audio')?.getAttribute('src')).toBe('blob:melories-test');
  });
});
