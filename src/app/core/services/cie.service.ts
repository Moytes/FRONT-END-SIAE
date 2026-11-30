import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api';
import {
  CIEEvaluationListItem,
  CIEDimensionCatalog,
  ApiResponse,
  CieComparacion,
  CieMomento,
  CieRespuestaInput,
  CreateCieEvaluationRequest
} from '../models/api-models';

@Injectable({ providedIn: 'root' })
export class CieService {
  constructor(private api: ApiService) {}

  /** GET /api/clinical/cie/catalogos/dimensiones */
  getDimensions(): Observable<CIEDimensionCatalog[]> {
    return this.api.get<CIEDimensionCatalog[]>('api/clinical/cie/catalogos/dimensiones');
  }

  /** GET /api/clinical/cie/evaluaciones?studentId=&schoolYearId=&dimensionId= */
  getEvaluations(studentId?: string, schoolYearId?: string, dimensionId?: string): Observable<CIEEvaluationListItem[]> {
    const params: string[] = [];
    if (studentId) params.push(`studentId=${studentId}`);
    if (schoolYearId) params.push(`schoolYearId=${schoolYearId}`);
    if (dimensionId) params.push(`dimensionId=${dimensionId}`);
    const qs = params.length ? `?${params.join('&')}` : '';
    return this.api.get<CIEEvaluationListItem[]>(`api/clinical/cie/evaluaciones${qs}`);
  }

  /** POST /api/clinical/cie/evaluaciones — devuelve el id de la evaluación creada. */
  createEvaluation(request: CreateCieEvaluationRequest): Observable<ApiResponse<number>> {
    return this.api.post<number>('api/clinical/cie/evaluaciones', request);
  }

  /** POST /api/clinical/cie/evaluaciones/{id}/respuestas */
  upsertAnswers(evaluationId: number | string, items: CieRespuestaInput[]): Observable<ApiResponse<unknown>> {
    return this.api.post<unknown>(`api/clinical/cie/evaluaciones/${evaluationId}/respuestas`, { items });
  }

  /** POST /api/clinical/cie/evaluaciones/{id}/fonoarticulador */
  upsertPhonologyAnswers(evaluationId: string, request: any): Observable<ApiResponse<string[]>> {
    return this.api.post<string[]>(`api/clinical/cie/evaluaciones/${evaluationId}/fonoarticulador`, request);
  }

  /** PUT /api/clinical/cie/evaluaciones/{id}/momento — marca INICIAL/SEGUIMIENTO/FINAL y su base. */
  updateMoment(evaluationId: number, momento: CieMomento, evaluacionBaseId?: number | null): Observable<ApiResponse<unknown>> {
    return this.api.put<unknown>(`api/clinical/cie/evaluaciones/${evaluationId}/momento`, { momento, evaluacionBaseId });
  }

  /** GET /api/clinical/cie/evaluaciones/comparar — si se omite antesId, usa la base ligada. */
  compare(despuesId: number, antesId?: number): Observable<CieComparacion> {
    const qs = `despuesId=${despuesId}` + (antesId ? `&antesId=${antesId}` : '');
    return this.api.get<CieComparacion>(`api/clinical/cie/evaluaciones/comparar?${qs}`);
  }
}
