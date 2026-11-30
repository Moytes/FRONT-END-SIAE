import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { CieComparacionPage } from './cie-comparacion';
import { CieService } from '../../core/services/cie.service';

describe('Comparación CIE', () => {
  it('rechaza un alumno diferente al del expediente de la URL', () => {
    TestBed.configureTestingModule({ providers: [
      provideRouter([]),
      { provide: ActivatedRoute, useValue: {} },
      { provide: CieService, useValue: { compare: () => of({ alumnoId: 'otro-alumno' }) } }
    ] });
    const page = TestBed.createComponent(CieComparacionPage).componentInstance;
    page.alumnoId = 'alumno';
    page.despuesId = 2;
    page.cargar();
    expect(page.data()).toBeNull();
    expect(page.error()).toContain('no corresponde');
  });

  it('muestra conteos sin puntajes globales y filtra subindicadores por tipo de cambio', () => {
    TestBed.configureTestingModule({ providers: [
      provideRouter([]),
      {
        provide: ActivatedRoute,
        useValue: {
          paramMap: of(convertToParamMap({ id: 'alumno', despuesId: '2' })),
          snapshot: { queryParamMap: convertToParamMap({}) }
        }
      },
      { provide: CieService, useValue: {
        getEvaluations: () => of([]),
        compare: () => of({
          alumnoId: 'alumno',
          alumnoNombre: 'Ana CIE',
          dimensionId: 1,
          dimensionNombre: 'Comunicación',
          antes: { id: 1, alumnoId: 'alumno', alumnoNombre: 'Ana CIE', cicloId: 1, dimensionId: 1, fecha: '2026-10-01', estado: 'EN_PROCESO', momento: 'INICIAL', createdAt: '2026-10-01T10:00:00Z' },
          despues: { id: 2, alumnoId: 'alumno', alumnoNombre: 'Ana CIE', cicloId: 1, dimensionId: 1, fecha: '2026-11-01', estado: 'EN_PROCESO', momento: 'SEGUIMIENTO', evaluacionBaseId: 1, createdAt: '2026-11-01T10:00:00Z' },
          resumen: { totalSubindicadores: 2, logradosAntes: 1, logradosDespues: 1, mejoraron: 1, empeoraron: 0, sinCambio: 0, sinDato: 1 },
          indicadores: [{
            indicadorId: 10, codigo: 'COM-1', nombre: 'Expresión', totalSubindicadores: 2, logradosAntes: 1, logradosDespues: 1,
            subindicadores: [
              { subindicadorId: 101, codigo: 'C1A', nombre: 'Pide objetos', logradoAntes: false, logradoDespues: true, nivelAyudaAntes: 3, nivelAyudaDespues: 1, cambio: 'MEJORO' },
              { subindicadorId: 102, codigo: 'C1B', nombre: 'Responde nombre', logradoAntes: null, logradoDespues: true, nivelAyudaAntes: null, nivelAyudaDespues: 2, cambio: 'SIN_DATO' }
            ]
          }]
        })
      } }
    ] });
    const f = TestBed.createComponent(CieComparacionPage);
    const page = f.componentInstance;
    f.detectChanges();

    expect(f.nativeElement.textContent).toContain('1 mejoraron');
    expect(f.nativeElement.textContent).toContain('1 sin dato');
    expect(page.indicadoresFiltrados()[0].subindicadores.length).toBe(2);

    page.filtro.set('MEJORO');
    expect(page.indicadoresFiltrados()[0].subindicadores.map(s => s.codigo)).toEqual(['C1A']);

    page.filtro.set('EMPEORO');
    expect(page.indicadoresFiltrados().length).toBe(0);
  });
});
