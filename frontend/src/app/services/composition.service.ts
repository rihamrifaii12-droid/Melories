import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  Composition,
  CompositionPage,
  CreateComposition,
  CreateScene,
  UpdateComposition,
  UpdateScene,
} from '../models/composition.model';

@Injectable({ providedIn: 'root' })
export class CompositionService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = '/api/compositions';

  getPage(page = 1, limit = 9): Observable<CompositionPage> {
    return this.http.get<CompositionPage>(this.apiUrl, { params: { page, limit } });
  }

  update(id: string, patch: UpdateComposition): Observable<Composition> {
    return this.http.patch<Composition>(`${this.apiUrl}/${id}`, patch);
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }

  createComposition(data: CreateComposition): Observable<Composition> {
    return this.http.post<Composition>(this.apiUrl, data);
  }

  getComposition(id: string): Observable<Composition> {
    return this.http.get<Composition>(`${this.apiUrl}/${id}`);
  }

  addScene(compositionId: string, data: CreateScene): Observable<Composition> {
    return this.http.post<Composition>(
      `${this.apiUrl}/${compositionId}/scenes`,
      data,
    );
  }

  updateScene(
    compositionId: string,
    sceneId: string,
    data: UpdateScene,
  ): Observable<Composition> {
    return this.http.patch<Composition>(
      `${this.apiUrl}/${compositionId}/scenes/${sceneId}`,
      data,
    );
  }

  deleteScene(compositionId: string, sceneId: string): Observable<Composition> {
    return this.http.delete<Composition>(
      `${this.apiUrl}/${compositionId}/scenes/${sceneId}`,
    );
  }

  uploadSceneAudio(
    compositionId: string,
    sceneId: string,
    file: File,
  ): Observable<Composition> {
    const formData = new FormData();
    formData.append('audio', file);
    return this.http.post<Composition>(
      `${this.apiUrl}/${compositionId}/scenes/${sceneId}/audio`,
      formData,
    );
  }

  getSceneAudio(compositionId: string, sceneId: string): Observable<Blob> {
    return this.http.get(
      `${this.apiUrl}/${compositionId}/scenes/${sceneId}/audio`,
      { responseType: 'blob' },
    );
  }

  deleteSceneAudio(compositionId: string, sceneId: string): Observable<Composition> {
    return this.http.delete<Composition>(
      `${this.apiUrl}/${compositionId}/scenes/${sceneId}/audio`,
    );
  }
}
