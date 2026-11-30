import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { CieEvaluacion } from './cie-evaluacion';
import { CieService } from '../../core/services/cie.service';
import { CatalogService } from '../../core/services/catalog.service';
import { ExpedienteService } from '../../core/services/expediente.service';

describe('Captura CIE', () => {
  function setup() {
    const createEvaluation = vi.fn((_request: any) => of({ data: 42 }));
    TestBed.configureTestingModule({ providers: [
      provideRouter([]),
      { provide: ActivatedRoute, useValue: {} },
      { provide: CieService, useValue: { createEvaluation } },
      { provide: CatalogService, useValue: {} },
      { provide: ExpedienteService, useValue: {} }
    ] });
    const page = TestBed.createComponent(CieEvaluacion).componentInstance;
    page.alumnoId = 'alumno';
    page.alumnoNombre.set('Alumno de prueba');
    page.cicloId.set('1');
    page.dimensiones.set([{ id: 1, nombre: 'Prueba', clave: 'DEMO', orden: 1, indicadores: [{
      id: 1, dimensionId: 1, nombre: 'Indicador', orden: 1, subindicadores: [{
        id: 11, indicadorId: 1, nombre: 'Observación', orden: 1
      }]
    }] }]);
    page.selectDimension(1);
    return { page, createEvaluation };
  }

  it('requiere un resultado observado y conserva la ausencia de respuesta', () => {
    const { page, createEvaluation } = setup();
    expect(page.puedeGuardar()).toBe(false);
    page.guardar();
    expect(createEvaluation).not.toHaveBeenCalled();
    expect(page.respuestas()[11].logrado).toBeNull();
  });

  it('envía cabecera y respuestas juntas con una clave de reintento estable', () => {
    const { page, createEvaluation } = setup();
    createEvaluation.mockReturnValue(throwError(() => ({ status: 503 })));
    page.setLogrado(11, 'true');
    page.guardar();
    page.guardar();
    expect(createEvaluation).toHaveBeenCalledTimes(2);
    const first = createEvaluation.mock.calls[0][0] as any;
    const retry = createEvaluation.mock.calls[1][0] as any;
    expect(first.clientRequestId).toBeTruthy();
    expect(retry.clientRequestId).toBe(first.clientRequestId);
    expect(first.respuestas).toEqual([{ subindicadorId: 11, logrado: true, nivelAyuda: null, observacion: undefined }]);
    expect(page.tieneCambiosSinGuardar()).toBe(true);
  });

  it('un seguimiento requiere una evaluación inicial disponible', () => {
    const { page } = setup();
    page.setLogrado(11, 'true');
    page.selectMomento('SEGUIMIENTO');
    expect(page.puedeGuardar()).toBe(false);
  });
});
