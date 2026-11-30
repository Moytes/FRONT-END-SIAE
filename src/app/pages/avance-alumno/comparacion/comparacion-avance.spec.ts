import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { ComparacionAvance } from './comparacion-avance';
import { EvaluacionPedagogicaService } from '../../../core/services/evaluacion-pedagogica.service';
import { Comparacion } from '../../../core/models/avance.models';

const ALUMNO = '11111111-1111-1111-1111-111111111111';

function comparacionDemo(alumnoId = ALUMNO): Comparacion {
  return {
    alumno: { id: alumnoId, nombreCompleto: 'Lucía Prueba Local', escuelaNombre: 'Escuela Uno', grupo: '1° A' },
    instrumento: { id: 1, clave: 'DEMO', nombre: 'Instrumento de demostración', version: '0.1', estadoValidacion: 'PENDIENTE', esDemostracion: true, disponible: true },
    avisoCausalidad: 'Los cambios observados no demuestran causalidad por sí solos.',
    avisoValidacion: 'Instrumento de demostración sin validación oficial.',
    inicial: { id: 10, fechaAplicacion: '2026-10-01', responsableRol: 'DOCENTE', esParcial: false },
    posterior: { id: 11, fechaAplicacion: '2026-11-01', responsableRol: 'DOCENTE', esParcial: false },
    cobertura: { indicadoresTotales: 2, indicadoresComparables: 1, avance: 1, sinCambio: 0, disminucion: 0, cambioSinDireccion: 0, informacionInsuficiente: 1 },
    areas: [{
      areaId: 1, nombre: 'Lectura', evaluadaEnInicial: true, evaluadaEnPosterior: true,
      cobertura: { indicadoresTotales: 2, indicadoresComparables: 1, avance: 1, sinCambio: 0, disminucion: 0, cambioSinDireccion: 0, informacionInsuficiente: 1 },
      indicadores: [
        {
          indicadorId: 101, clave: 'LEC-01', descripcion: 'Identifica letras', tipoEscala: 'ORDINAL', direccion: 'MAYOR_ES_MEJOR',
          inicial: { estado: 'REGISTRADO', valor: 1, etiqueta: 'Aún no' },
          posterior: { estado: 'REGISTRADO', valor: 2, etiqueta: 'Con apoyo' },
          cambio: 'AVANCE'
        },
        {
          indicadorId: 102, clave: 'LEC-02', descripcion: 'Responde preguntas', tipoEscala: 'ORDINAL', direccion: 'MAYOR_ES_MEJOR',
          inicial: { estado: 'NO_EVALUADO' },
          posterior: { estado: 'REGISTRADO', valor: 2, etiqueta: 'Con apoyo' },
          cambio: 'INFORMACION_INSUFICIENTE',
          motivo: 'En la evaluación inicial está no evaluado.'
        }
      ]
    }],
    actividadesRelacionadas: [],
    interpretaciones: []
  };
}

function configurar(servicio: Partial<Record<keyof EvaluacionPedagogicaService, any>>) {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      {
        provide: EvaluacionPedagogicaService,
        useValue: {
          getComparacion: () => of(comparacionDemo()),
          getContexto: () => of({ alumno: comparacionDemo().alumno, permisos: { puedeConsultar: true, puedeRegistrar: true, puedeAnularFinalizadas: false } }),
          getPares: () => of([{ inicialId: 10, posteriorId: 11, inicialFecha: '2026-10-01', posteriorFecha: '2026-11-01', instrumentoNombre: 'Demo', instrumentoVersion: '0.1' }]),
          agregarInterpretacion: () => of({ id: 1, texto: 'ok', autorNombre: 'Doc', autorRol: 'DOCENTE', fecha: '2026-11-02' }),
          ...servicio
        }
      },
      {
        provide: ActivatedRoute,
        useValue: {
          snapshot: { paramMap: convertToParamMap({ id: ALUMNO, evalId: '11' }) },
          paramMap: of(convertToParamMap({ id: ALUMNO, evalId: '11' }))
        }
      }
    ]
  });
}

describe('ComparacionAvance', () => {
  it('muestra cobertura sin puntaje global, aviso de causalidad e indicadores detallados', () => {
    configurar({});
    const f = TestBed.createComponent(ComparacionAvance);
    f.detectChanges();
    const texto = f.nativeElement.textContent as string;
    expect(texto).toContain('Lucía Prueba Local');
    expect(texto).toContain('No se calcula un puntaje ni un porcentaje global');
    expect(texto).toContain('LEC-01');
    expect(texto).toContain('LEC-02');
    expect(texto).toContain('Información insuficiente');
    expect(texto).not.toMatch(/\d+\s*%/);
  });

  it('muestra «Sin acceso» ante 403 o cuando el alumno de la respuesta no coincide con la ruta', () => {
    configurar({ getComparacion: () => throwError(() => ({ status: 403 })) });
    const f403 = TestBed.createComponent(ComparacionAvance);
    f403.detectChanges();
    expect(f403.nativeElement.textContent).toContain('Sin acceso');

    TestBed.resetTestingModule();
    configurar({ getComparacion: () => of(comparacionDemo('otro-alumno')) });
    const fMismatch = TestBed.createComponent(ComparacionAvance);
    fMismatch.detectChanges();
    expect(fMismatch.componentInstance.sinPermiso()).toBe(true);
  });

  it('valida interpretación vacía y registra interpretación pedagógica válida', () => {
    const agregarInterpretacion = vi.fn(() => of({ id: 9, texto: 'Avance sólido', autorNombre: 'Doc', autorRol: 'DOCENTE', fecha: '2026-11-02' }));
    configurar({ agregarInterpretacion });
    const f = TestBed.createComponent(ComparacionAvance);
    f.detectChanges();
    const c = f.componentInstance;

    c.textoInterpretacion = '   ';
    c.guardarInterpretacion();
    expect(agregarInterpretacion).not.toHaveBeenCalled();
    expect(c.errorInterpretacion()).toContain('Escriba');

    c.textoInterpretacion = 'Avance sólido en lectura';
    c.guardarInterpretacion();
    expect(agregarInterpretacion).toHaveBeenCalledWith(11, 'Avance sólido en lectura');
    expect(c.okInterpretacion()).toContain('registrada');
  });
});
