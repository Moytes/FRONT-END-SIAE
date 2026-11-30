import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { InstrumentosAdmin } from './instrumentos-admin';
import { EvaluacionPedagogicaService } from '../../../core/services/evaluacion-pedagogica.service';
import { InstrumentoResumen } from '../../../core/models/avance.models';

const demo: InstrumentoResumen = {
  id: 1, clave: 'DEMO', nombre: 'Demo', version: '0.1', estadoValidacion: 'PENDIENTE',
  esDemostracion: true, disponible: true, evaluacionesRegistradas: 2
};

describe('InstrumentosAdmin', () => {
  function crear(servicio: Partial<EvaluacionPedagogicaService>) {
    TestBed.configureTestingModule({ providers: [{ provide: EvaluacionPedagogicaService, useValue: servicio }] });
    const f = TestBed.createComponent(InstrumentosAdmin);
    f.detectChanges();
    return f;
  }

  it('lista versiones con su estado y si están congeladas', () => {
    const f = crear({ getInstrumentos: () => of([demo]) } as any);
    const t = f.nativeElement.textContent as string;
    expect(t).toContain('DEMOSTRACIÓN');
    expect(t).toContain('Validación pendiente');
    expect(t).toContain('congelada');
  });

  it('no permite validar sin referencia ni validar un instrumento de demostración', () => {
    const cambiar = vi.fn();
    const f = crear({ getInstrumentos: () => of([demo]), cambiarEstadoInstrumento: cambiar } as any);
    const c = f.componentInstance;
    c.editarEstado(demo);
    c.estadoForm.estado = 'VALIDADO';
    c.guardarEstado(demo);
    expect(cambiar).not.toHaveBeenCalled();
    expect(c.erroresEstado()['notaValidacion']).toBeTruthy();
    expect(c.erroresEstado()['estadoValidacion']).toBeTruthy();
  });

  it('detecta JSON inválido antes de enviar', () => {
    const crearInstr = vi.fn();
    const f = crear({ getInstrumentos: () => of([]), crearInstrumento: crearInstr } as any);
    const c = f.componentInstance;
    c.nuevo();
    expect(c.vistaPrevia()).toEqual({ escalas: 1, areas: 1, indicadores: 1 });
    c.json = '{ roto';
    c.crear();
    expect(crearInstr).not.toHaveBeenCalled();
    expect(c.erroresAlta()[0].mensaje).toContain('JSON');
  });
});
