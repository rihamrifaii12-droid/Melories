import { TestBed } from '@angular/core/testing';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { CompositionService } from './composition.service';
import { Composition, CompositionNote } from '../models/composition.model';

describe('CompositionService', () => {
  let service: CompositionService;
  let httpTesting: HttpTestingController;

  const composition: Composition = {
    _id: 'composition-1',
    title: 'Falling',
    description: 'Demo',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    scenes: [],
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        CompositionService,
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    service = TestBed.inject(CompositionService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('creates a composition through the API', () => {
    service
      .createComposition({ title: 'Falling', description: 'Demo' })
      .subscribe((result) => expect(result).toEqual(composition));

    const request = httpTesting.expectOne('/api/compositions');
    expect(request.request.method).toBe('POST');
    request.flush(composition);
  });

  it('retrieves a page with the requested parameters', () => {
    const page = {
      docs: [composition], totalDocs: 10, page: 2, totalPages: 2,
      hasPrevPage: true, hasNextPage: false,
    };
    service.getPage(2, 9).subscribe((result) => expect(result).toEqual(page));

    const request = httpTesting.expectOne('/api/compositions?page=2&limit=9');
    expect(request.request.method).toBe('GET');
    request.flush(page);
  });

  it('patches composition notes', () => {
    const notes: CompositionNote[] = [{ instrument: 'oud', pitch: 'D#4', step: 5, duration: 2 }];
    service.update(composition._id, { notes }).subscribe((result) => expect(result.notes).toEqual(notes));

    const request = httpTesting.expectOne('/api/compositions/composition-1');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ notes });
    request.flush({ ...composition, notes });
  });

  it('deletes a composition', () => {
    service.delete(composition._id).subscribe();
    const request = httpTesting.expectOne('/api/compositions/composition-1');
    expect(request.request.method).toBe('DELETE');
    request.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('adds a scene to a composition', () => {
    const scene = {
      title: 'Intro',
      description: 'Opening',
      emotion: 'Calm',
      color: '#ffffff',
      instruments: ['Piano'],
      musicalNotes: 'Arpège doux.',
    };

    service
      .addScene(composition._id, scene)
      .subscribe((result) => expect(result.scenes[0].order).toBe(1));

    const request = httpTesting.expectOne(
      '/api/compositions/composition-1/scenes',
    );
    expect(request.request.method).toBe('POST');
    request.flush({
      ...composition,
      scenes: [{ _id: 'scene-1', ...scene, order: 1 }],
    });
  });

  it('updates a scene without sending an order', () => {
    const update = {
      title: 'Montée',
      instruments: ['Piano', 'Cordes'],
      musicalNotes: 'Les cordes arrivent progressivement.',
    };

    service.updateScene(composition._id, 'scene-1', update).subscribe();

    const request = httpTesting.expectOne(
      '/api/compositions/composition-1/scenes/scene-1',
    );
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual(update);
    expect(request.request.body.order).toBeUndefined();
    request.flush(composition);
  });

  it('deletes a scene', () => {
    service.deleteScene(composition._id, 'scene-1').subscribe();

    const request = httpTesting.expectOne(
      '/api/compositions/composition-1/scenes/scene-1',
    );
    expect(request.request.method).toBe('DELETE');
    request.flush(composition);
  });

  it('uploads audio as FormData', () => {
    const file = new File(['audio'], 'demo.mp3', { type: 'audio/mpeg' });
    service.uploadSceneAudio(composition._id, 'scene-1', file).subscribe();

    const request = httpTesting.expectOne(
      '/api/compositions/composition-1/scenes/scene-1/audio',
    );
    expect(request.request.method).toBe('POST');
    expect(request.request.body instanceof FormData).toBe(true);
    expect((request.request.body as FormData).get('audio')).toBe(file);
    request.flush(composition);
  });

  it('retrieves protected audio as a Blob', () => {
    const audio = new Blob(['audio'], { type: 'audio/mpeg' });
    service.getSceneAudio(composition._id, 'scene-1').subscribe((result) => {
      expect(result.type).toBe('audio/mpeg');
    });

    const request = httpTesting.expectOne(
      '/api/compositions/composition-1/scenes/scene-1/audio',
    );
    expect(request.request.method).toBe('GET');
    expect(request.request.responseType).toBe('blob');
    request.flush(audio);
  });

  it('deletes scene audio', () => {
    service.deleteSceneAudio(composition._id, 'scene-1').subscribe();

    const request = httpTesting.expectOne(
      '/api/compositions/composition-1/scenes/scene-1/audio',
    );
    expect(request.request.method).toBe('DELETE');
    request.flush(composition);
  });
});
