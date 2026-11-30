import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs/operators';
import { ApiService } from './api';

export interface FamilyFeedback {
  id: number;
  studentId: string;
  authorId: string;
  studentName: string;
  authorName: string;
  title: string;
  body: string;
  status: 'BORRADOR' | 'PUBLICADA';
  version: number;
  createdAt: string;
  publishedAt?: string;
  notificationId?: number;
}
export interface FeedbackHistory {
  studentId: string;
  studentName: string;
  items: FamilyFeedback[];
}
export interface FeedbackDraft {
  title: string;
  body: string;
  version: number;
  requestId: string;
}
@Injectable({ providedIn:'root' })
export class FamilyFeedbackService {
  private api = inject(ApiService);
  history(studentId: string) { return this.api.get<FeedbackHistory>('api/retroalimentaciones/alumnos/' + studentId); }
  detail(id: number) { return this.api.get<FamilyFeedback>('api/retroalimentaciones/' + id); }
  create(studentId: string, draft: FeedbackDraft) {
    return this.api.post<FamilyFeedback>('api/retroalimentaciones/alumnos/' + studentId, draft).pipe(map(r => r.data));
  }
  update(id: number, draft: FeedbackDraft) {
    return this.api.put<FamilyFeedback>('api/retroalimentaciones/' + id, draft).pipe(map(r => r.data));
  }
  publish(id: number, version: number) {
    return this.api.post('api/retroalimentaciones/' + id + '/publicar', { version });
  }
}
