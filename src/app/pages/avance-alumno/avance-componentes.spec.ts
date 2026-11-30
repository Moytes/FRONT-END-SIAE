import { TestBed } from '@angular/core/testing';
import { provideRouter, ActivatedRoute, convertToParamMap } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AvanceAlumno } from './avance-alumno';
import { EvaluacionForm } from './evaluacion-form/evaluacion-form';
import { EvaluacionPedagogicaService } from '../../core/services/evaluacion-pedagogica.service';
import { AuthService } from '../../services/auth.service';
import { Instrumento, ResumenAvance } from '../../core/models/avance.models';

const ALUMNO = '11111111-1111-1111-1111-111111111111';

const resumenVacio: ResumenAvance = {
  alumno: { id: ALUMNO, nombreCompleto: 'Ana Prueba', escuelaNombre: 'Escuela Uno', grupo: '2° A' },
  permisos: { puedeConsultar: true, puedeRegistrar: true, puedeAnularFinalizadas: false },
  evaluacionesFinalizadas: 0,
  borradores: 0,
  porInstrumento: [],
  cumplimientoActividades: { asignadas: 3, pendientes: 1, enProgreso: 0, completadas: 2, evaluadas: 0 },
  notaSeparacion: 'Terminar actividades no significa necesariamente mejorar.'
};

const instrumento: Instrumento = {
  id: 1, clave: 'DEMO', nombre: 'Demo', version: '0.1', estadoValidacion: 'PENDIENTE', esDemostracion: true, disponible: true,
  escalas: [{ id: 1, clave: 'N', nombre: 'Nivel', tipo: 'ORDINAL', direccion: 'MAYOR_ES_MEJOR',
    opciones: [{ escalaId: 1, valor: 1, etiqueta: 'Aún no', orden: 1 }, { escalaId: 1, valor: 2, etiqueta: 'Con apoyo', orden: 2 }] }],
  areas: [{ id: 10, clave: 'L', nombre: 'Lectura', orden: 1,
    indicadores: [{ id: 100, areaId: 10, escalaId: 1, clave: 'L-1', descripcion: 'Identifica letras', orden: 1 }] }]
};

function servicioFalso(over: Partial<Record<keyof EvaluacionPedagogicaService, any>> = {}) {
  return {
    getResumen: () => of(resumenVacio),
    getHistorial: () => of({ items: [], total: 0, pagina: 1, tamanoPagina: 10 }),
    getInstrumentos: () => of([]),
    getInstrumento: () => of(instrumento),
    getContexto: () => of({ alumno: resumenVacio.alumno, permisos: resumenVacio.permisos }),
    getActividadesAlumno: () => of([]),
    getInicialesVigentes: () => of([]),
    getPares: () => of([]),
    ...over
  };
}

function configurar(servicio: any, params: Record<string, string>) {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: EvaluacionPedagogicaService, useValue: servicio },
      { provide: AuthService, useValue: { currentUser: () => ({ name: 'Doc', fatherLastName: 'Uno' }), hasPermission: () => true } },
      { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap(params), queryParamMap: convertToParamMap({}) } } }
    ]
  });
}

describe('AvanceAlumno', () => {
  it('muestra estado vacío y el cumplimiento de actividades en bloque separado', () => {
    configurar(servicioFalso(), { id: ALUMNO });
    const f = TestBed.createComponent(AvanceAlumno);
    f.detectChanges();
    const texto = f.nativeElement.textContent as string;
    expect(texto).toContain('Ana Prueba');
    expect(texto).toContain('Aún no hay comparaciones válidas');
    expect(texto).toContain('Cumplimiento de actividades');
    expect(texto).toContain('No hay evaluaciones que coincidan');
    expect(texto).not.toMatch(/\d+\s*%/); // sin porcentajes de avance
  });

  it('ofrece comparar únicamente las posteriores que la API reconoce como compatibles', () => {
    const posterior = {
      id: 1, tipo: 'POSTERIOR', estado: 'FINALIZADA', fechaAplicacion: '2026-11-01',
      areas: ['Lectura'], instrumentoNombre: 'Lectura', instrumentoVersion: '1', responsableRol: 'DOCENTE'
    };
    configurar(servicioFalso({
      getHistorial: () => of({ items: [posterior, { ...posterior, id: 2 }], total: 2, pagina: 1, tamanoPagina: 10 }),
      getPares: () => of([{ inicialId: 3, posteriorId: 2 }])
    }), { id: ALUMNO });

    const f = TestBed.createComponent(AvanceAlumno);
    f.detectChanges();

    const enlaces = Array.from(f.nativeElement.querySelectorAll('tbody a')) as HTMLAnchorElement[];
    const comparar = enlaces.filter(enlace => enlace.textContent.trim() === 'Comparar');
    expect(comparar.map(enlace => enlace.getAttribute('href'))).toEqual([
      `/alumnos/${ALUMNO}/evaluaciones/2/comparacion`
    ]);
  });

  it('muestra «Sin acceso» ante 403', () => {
    configurar(servicioFalso({ getResumen: () => throwError(() => ({ status: 403 })) }), { id: ALUMNO });
    const f = TestBed.createComponent(AvanceAlumno);
    f.detectChanges();
    expect(f.nativeElement.textContent).toContain('Sin acceso');
  });

  it('muestra error con opción de reintentar', () => {
    configurar(servicioFalso({ getResumen: () => throwError(() => ({ status: 500, error: { message: 'Falla' } })) }), { id: ALUMNO });
    const f = TestBed.createComponent(AvanceAlumno);
    f.detectChanges();
    expect(f.nativeElement.textContent).toContain('Falla');
    expect(f.nativeElement.textContent).toContain('Reintentar');
  });
});

describe('EvaluacionForm', () => {
  it('ofrece «No evaluado» separado de los niveles y no finaliza con pendientes', () => {
    configurar(servicioFalso({ getInstrumentos: () => of([instrumento]) }), { id: ALUMNO });
    const f = TestBed.createComponent(EvaluacionForm);
    f.detectChanges();
    const c = f.componentInstance;
    c.form.instrumentoId = 1;
    c.alElegirInstrumento();
    c.toggleArea(10, true);
    f.detectChanges();

    const radios = Array.from(f.nativeElement.querySelectorAll('input[name="ind-100"]')) as HTMLInputElement[];
    expect(radios.length).toBe(3); // 2 niveles + No evaluado
    expect(f.nativeElement.querySelector('.nivel-no-evaluado')?.textContent).toContain('No evaluado');
    expect(f.nativeElement.textContent).toContain('DEMOSTRACIÓN');

    const confirmSpy = vi.spyOn(window, 'confirm');
    c.finalizar();
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(c.errores()['respuestas']).toContain('Faltan 1');
    confirmSpy.mockRestore();
  });

  it('detecta cambios sin guardar', () => {
    configurar(servicioFalso(), { id: ALUMNO });
    const f = TestBed.createComponent(EvaluacionForm);
    f.detectChanges();
    expect(f.componentInstance.tieneCambiosSinGuardar()).toBe(false);
    f.componentInstance.form.observaciones = 'nota';
    expect(f.componentInstance.tieneCambiosSinGuardar()).toBe(true);
  });

  it('rechaza fecha futura antes de enviar', () => {
    const crear = vi.fn();
    configurar(servicioFalso({ crear }), { id: ALUMNO });
    const f = TestBed.createComponent(EvaluacionForm);
    f.detectChanges();
    const c = f.componentInstance;
    c.form.instrumentoId = 1;
    c.form.areaIds = [10];
    c.form.fechaAplicacion = '2999-01-01';
    c.guardarBorrador();
    expect(crear).not.toHaveBeenCalled();
    expect(c.errores()['fechaAplicacion']).toContain('futura');
  });
});
