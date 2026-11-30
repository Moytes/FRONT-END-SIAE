import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { CAMBIO_INFO, confirmarSalidaGuard, hoyIso, leerError } from './avance-shared';
import { EvaluacionPedagogicaService } from '../../core/services/evaluacion-pedagogica.service';
import { CambioIndicador } from '../../core/models/avance.models';

describe('avance-shared', () => {
  it('cada resultado tiene texto y símbolo (no depende solo del color)', () => {
    const claves: CambioIndicador[] = [
      'AVANCE', 'SIN_CAMBIO_OBSERVABLE', 'DISMINUCION', 'CAMBIO_SIN_DIRECCION', 'INFORMACION_INSUFICIENTE'
    ];
    for (const k of claves) {
      expect(CAMBIO_INFO[k].etiqueta.length).toBeGreaterThan(3);
      expect(CAMBIO_INFO[k].simbolo.length).toBeGreaterThan(0);
    }
    expect(CAMBIO_INFO.SIN_CAMBIO_OBSERVABLE.ayuda).toContain('No equivale a un fracaso');
  });

  it('lee mensaje y errores por campo del backend', () => {
    const r = leerError({ status: 400, error: { message: 'Revise', errores: { fechaAplicacion: 'Futura' } } }, 'x');
    expect(r.mensaje).toBe('Revise');
    expect(r.campos['fechaAplicacion']).toBe('Futura');
  });

  it('distingue sin conexión y sin permiso', () => {
    expect(leerError({ status: 0 }, 'x').mensaje).toContain('conexión');
    expect(leerError({ status: 403, error: {} }, 'x').mensaje).toContain('permiso');
  });

  it('hoyIso tiene formato yyyy-MM-dd', () => {
    expect(hoyIso()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('la guardia solo pregunta si hay cambios sin guardar', () => {
    const spy = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const run = (dirty: boolean) =>
      (confirmarSalidaGuard as any)({ tieneCambiosSinGuardar: () => dirty }, null, null, null);
    expect(run(false)).toBe(true);
    expect(spy).not.toHaveBeenCalled();
    expect(run(true)).toBe(false);
    expect(spy).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });
});

describe('EvaluacionPedagogicaService', () => {
  let service: EvaluacionPedagogicaService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(EvaluacionPedagogicaService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('arma la consulta paginada con filtros', () => {
    service.getHistorial('abc', { desde: '2026-01-01', estado: 'FINALIZADA', areaId: 3, pagina: 2, tamanoPagina: 10 }).subscribe();
    const req = http.expectOne(r => r.url.startsWith('api/evaluaciones-pedagogicas/alumnos/abc/evaluaciones'));
    expect(req.request.url).toContain('desde=2026-01-01');
    expect(req.request.url).toContain('estado=FINALIZADA');
    expect(req.request.url).toContain('areaId=3');
    expect(req.request.url).toContain('pagina=2');
    req.flush({ statusCode: 200, data: { items: [], total: 0, pagina: 2, tamanoPagina: 10 } });
  });

  it('envía la versión al finalizar (control de concurrencia)', () => {
    service.finalizar(7, 3).subscribe();
    const req = http.expectOne('api/evaluaciones-pedagogicas/evaluaciones/7/finalizar');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ version: 3 });
    req.flush({ statusCode: 200, data: { id: 7, version: 4 } });
  });
});
