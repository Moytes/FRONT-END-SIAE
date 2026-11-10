import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiService } from './api';
import {
  ActividadRelacionada,
  CrearInstrumentoRequest,
  InstrumentoHistorial,
  AlumnoAvanceContexto,
  Comparacion,
  EvaluacionDetalle,
  EvaluacionListItem,
  FiltroHistorial,
  GuardarEvaluacionRequest,
  Instrumento,
  InstrumentoResumen,
  Pagina,
  ParComparable,
  ResultadoEscritura,
  ResumenAvance
} from '../models/avance.models';

/**
 * Evaluaciones y avance por alumno (fase 3) — /api/evaluaciones-pedagogicas (backend-reportes).
 * Todos los permisos y reglas se validan en el servidor; la interfaz solo los refleja.
 */
@Injectable({ providedIn: 'root' })
export class EvaluacionPedagogicaService {
  private readonly base = 'api/evaluaciones-pedagogicas';

  constructor(private api: ApiService) {}

  getContexto(alumnoId: string): Observable<AlumnoAvanceContexto> {
    return this.api.get<AlumnoAvanceContexto>(`${this.base}/alumnos/${enc(alumnoId)}/contexto`);
  }

  getResumen(alumnoId: string): Observable<ResumenAvance> {
    return this.api.get<ResumenAvance>(`${this.base}/alumnos/${enc(alumnoId)}/resumen`);
  }

  getHistorial(alumnoId: string, filtro: FiltroHistorial): Observable<Pagina<EvaluacionListItem>> {
    const params = new URLSearchParams();
    if (filtro.desde) params.set('desde', filtro.desde);
    if (filtro.hasta) params.set('hasta', filtro.hasta);
    if (filtro.areaId) params.set('areaId', String(filtro.areaId));
    if (filtro.estado) params.set('estado', filtro.estado);
    params.set('pagina', String(filtro.pagina ?? 1));
    params.set('tamanoPagina', String(filtro.tamanoPagina ?? 20));
    return this.api.get<Pagina<EvaluacionListItem>>(
      `${this.base}/alumnos/${enc(alumnoId)}/evaluaciones?${params.toString()}`
    );
  }

  getInicialesVigentes(alumnoId: string): Observable<EvaluacionListItem[]> {
    return this.api.get<EvaluacionListItem[]>(`${this.base}/alumnos/${enc(alumnoId)}/iniciales-vigentes`);
  }

  getPares(alumnoId: string): Observable<ParComparable[]> {
    return this.api.get<ParComparable[]>(`${this.base}/alumnos/${enc(alumnoId)}/pares`);
  }

  getActividadesAlumno(alumnoId: string): Observable<ActividadRelacionada[]> {
    return this.api.get<ActividadRelacionada[]>(`${this.base}/alumnos/${enc(alumnoId)}/actividades`);
  }

  getInstrumentos(soloDisponibles = true): Observable<InstrumentoResumen[]> {
    return this.api.get<InstrumentoResumen[]>(`${this.base}/instrumentos?soloDisponibles=${soloDisponibles}`);
  }

  getInstrumento(id: number): Observable<Instrumento> {
    return this.api.get<Instrumento>(`${this.base}/instrumentos/${id}`);
  }

  crearInstrumento(req: CrearInstrumentoRequest): Observable<{ id: number }> {
    return this.api.post<{ id: number }>(`${this.base}/instrumentos`, req).pipe(map(r => r.data));
  }

  cambiarEstadoInstrumento(
    id: number,
    estadoValidacion: string,
    notaValidacion: string | null,
    disponible: boolean
  ): Observable<unknown> {
    return this.api
      .put<unknown>(`${this.base}/instrumentos/${id}/estado`, { estadoValidacion, notaValidacion, disponible })
      .pipe(map(r => r.data));
  }

  getHistorialInstrumento(id: number): Observable<InstrumentoHistorial[]> {
    return this.api.get<InstrumentoHistorial[]>(`${this.base}/instrumentos/${id}/historial`);
  }

  getEvaluacion(id: number): Observable<EvaluacionDetalle> {
    return this.api.get<EvaluacionDetalle>(`${this.base}/evaluaciones/${id}`);
  }

  crear(req: GuardarEvaluacionRequest): Observable<ResultadoEscritura> {
    return this.api.post<ResultadoEscritura>(`${this.base}/evaluaciones`, req).pipe(map(r => r.data));
  }

  actualizar(id: number, req: GuardarEvaluacionRequest): Observable<ResultadoEscritura> {
    return this.api.put<ResultadoEscritura>(`${this.base}/evaluaciones/${id}`, req).pipe(map(r => r.data));
  }

  finalizar(id: number, version: number): Observable<ResultadoEscritura> {
    return this.api.post<ResultadoEscritura>(`${this.base}/evaluaciones/${id}/finalizar`, { version }).pipe(map(r => r.data));
  }

  anular(id: number, version: number, motivo: string): Observable<ResultadoEscritura> {
    return this.api
      .post<ResultadoEscritura>(`${this.base}/evaluaciones/${id}/anular`, { version, motivo })
      .pipe(map(r => r.data));
  }

  crearRevision(id: number): Observable<ResultadoEscritura> {
    return this.api.post<ResultadoEscritura>(`${this.base}/evaluaciones/${id}/revision`, {}).pipe(map(r => r.data));
  }

  getComparacion(posteriorId: number): Observable<Comparacion> {
    return this.api.get<Comparacion>(`${this.base}/evaluaciones/${posteriorId}/comparacion`);
  }

  agregarInterpretacion(posteriorId: number, texto: string): Observable<{ id: number }> {
    return this.api
      .post<{ id: number }>(`${this.base}/evaluaciones/${posteriorId}/interpretaciones`, { texto })
      .pipe(map(r => r.data));
  }
}

function enc(v: string): string {
  return encodeURIComponent(v);
}
