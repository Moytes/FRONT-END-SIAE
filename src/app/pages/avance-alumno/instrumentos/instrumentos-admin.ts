import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { EvaluacionPedagogicaService } from '../../../core/services/evaluacion-pedagogica.service';
import {
  CrearInstrumentoRequest,
  Instrumento,
  InstrumentoHistorial,
  InstrumentoResumen
} from '../../../core/models/avance.models';
import { leerError } from '../avance-shared';

type EstadoValidacion = 'PENDIENTE' | 'VALIDADO' | 'RETIRADO';

/** Plantilla de ejemplo (estructura, no contenido validado). */
const PLANTILLA: CrearInstrumentoRequest = {
  clave: 'CLAVE-INSTRUMENTO',
  nombre: 'Nombre del instrumento',
  version: '1.0',
  descripcion: 'Descripción y propósito.',
  esDemostracion: false,
  escalas: [
    {
      clave: 'NIVEL',
      nombre: 'Nivel de logro',
      tipo: 'ORDINAL',
      direccion: 'MAYOR_ES_MEJOR',
      opciones: [
        { valor: 1, etiqueta: 'Nivel 1', descripcion: 'Descripción del nivel' },
        { valor: 2, etiqueta: 'Nivel 2' },
        { valor: 3, etiqueta: 'Nivel 3' }
      ]
    }
  ],
  areas: [
    {
      clave: 'AREA1',
      nombre: 'Nombre del área',
      indicadores: [{ clave: 'A1-01', descripcion: 'Descripción observable del indicador', escala: 'NIVEL' }]
    }
  ]
};

/**
 * Alta de versiones de instrumentos y registro de su validación pedagógica (USEBEQ).
 * Una versión con evaluaciones queda congelada: los cambios se publican como versión nueva.
 */
@Component({
  selector: 'app-instrumentos-admin',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './instrumentos-admin.html',
  styleUrls: ['../avance.css', './instrumentos-admin.css']
})
export class InstrumentosAdmin implements OnInit {
  private service = inject(EvaluacionPedagogicaService);

  readonly estados: EstadoValidacion[] = ['PENDIENTE', 'VALIDADO', 'RETIRADO'];
  readonly estadoLabel: Record<EstadoValidacion, string> = {
    PENDIENTE: 'Validación pendiente',
    VALIDADO: 'Validado por USEBEQ',
    RETIRADO: 'Retirado'
  };

  cargando = signal(true);
  error = signal('');
  sinPermiso = signal(false);
  lista = signal<InstrumentoResumen[]>([]);

  // Cambio de estado
  editandoId = signal<number | null>(null);
  estadoForm: { estado: EstadoValidacion; nota: string; disponible: boolean } = { estado: 'PENDIENTE', nota: '', disponible: true };
  erroresEstado = signal<Record<string, string>>({});

  // Historial
  historialId = signal<number | null>(null);
  historial = signal<InstrumentoHistorial[]>([]);

  // Alta
  mostrarAlta = signal(false);
  json = '';
  erroresAlta = signal<{ campo: string; mensaje: string }[]>([]);
  mensajeAlta = signal('');
  vistaPrevia = signal<{ areas: number; indicadores: number; escalas: number } | null>(null);

  guardando = signal(false);
  aviso = signal('');

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.cargando.set(true);
    this.error.set('');
    this.service.getInstrumentos(false).subscribe({
      next: l => {
        this.lista.set(l);
        this.cargando.set(false);
      },
      error: err => {
        this.cargando.set(false);
        if (err?.status === 403) this.sinPermiso.set(true);
        else this.error.set(leerError(err, 'No se pudieron cargar los instrumentos.').mensaje);
      }
    });
  }

  // ── Estado de validación ────────────────────────────────────────────────

  editarEstado(i: InstrumentoResumen): void {
    this.erroresEstado.set({});
    this.estadoForm = { estado: i.estadoValidacion, nota: i.notaValidacion ?? '', disponible: i.disponible };
    this.editandoId.set(i.id);
  }

  guardarEstado(i: InstrumentoResumen): void {
    if (this.guardando()) return;
    const e: Record<string, string> = {};
    if (this.estadoForm.estado === 'VALIDADO' && !this.estadoForm.nota.trim())
      e['notaValidacion'] = 'Indique el oficio, acta o referencia de la validación.';
    if (this.estadoForm.estado === 'VALIDADO' && i.esDemostracion)
      e['estadoValidacion'] = 'Un instrumento de demostración no puede validarse.';
    this.erroresEstado.set(e);
    if (Object.keys(e).length) return;

    if (this.estadoForm.estado === 'VALIDADO' &&
        !confirm(`¿Registrar «${i.nombre} v${i.version}» como validado por USEBEQ? Los resultados dejarán de mostrar el aviso de validación pendiente.`))
      return;

    this.guardando.set(true);
    this.service
      .cambiarEstadoInstrumento(i.id, this.estadoForm.estado, this.estadoForm.nota.trim() || null, this.estadoForm.disponible)
      .pipe(finalize(() => this.guardando.set(false)))
      .subscribe({
        next: () => {
          this.editandoId.set(null);
          this.aviso.set('Estado actualizado.');
          this.cargar();
          if (this.historialId() === i.id) this.verHistorial(i.id, true);
        },
        error: err => {
          const { mensaje, campos } = leerError(err, 'No se pudo actualizar el estado.');
          this.erroresEstado.set(Object.keys(campos).length ? campos : { general: mensaje });
        }
      });
  }

  verHistorial(id: number, forzar = false): void {
    if (this.historialId() === id && !forzar) {
      this.historialId.set(null);
      return;
    }
    this.historialId.set(id);
    this.historial.set([]);
    this.service.getHistorialInstrumento(id).subscribe({ next: h => this.historial.set(h), error: () => this.historial.set([]) });
  }

  // ── Alta ────────────────────────────────────────────────────────────────

  nuevo(): void {
    this.json = JSON.stringify(PLANTILLA, null, 2);
    this.abrirAlta();
  }

  /** Copia la estructura de una versión existente para publicar una nueva. */
  nuevaVersionDe(i: InstrumentoResumen): void {
    this.service.getInstrumento(i.id).subscribe({
      next: instr => {
        this.json = JSON.stringify(this.aRequest(instr), null, 2);
        this.abrirAlta();
        this.mensajeAlta.set(`Copia de «${instr.nombre} v${instr.version}». Cambie el número de versión antes de crearla.`);
      },
      error: err => this.aviso.set(leerError(err, 'No se pudo cargar el instrumento.').mensaje)
    });
  }

  private abrirAlta(): void {
    this.erroresAlta.set([]);
    this.mensajeAlta.set('');
    this.mostrarAlta.set(true);
    this.previsualizar();
  }

  previsualizar(): CrearInstrumentoRequest | null {
    try {
      const r = JSON.parse(this.json) as CrearInstrumentoRequest;
      this.vistaPrevia.set({
        areas: r.areas?.length ?? 0,
        indicadores: (r.areas ?? []).reduce((n, a) => n + (a.indicadores?.length ?? 0), 0),
        escalas: r.escalas?.length ?? 0
      });
      return r;
    } catch {
      this.vistaPrevia.set(null);
      return null;
    }
  }

  crear(): void {
    if (this.guardando()) return;
    this.erroresAlta.set([]);
    const req = this.previsualizar();
    if (!req) {
      this.erroresAlta.set([{ campo: 'JSON', mensaje: 'El texto no es un JSON válido.' }]);
      return;
    }
    if (!confirm(`¿Crear «${req.nombre} v${req.version}»? Quedará con validación pendiente.`)) return;

    this.guardando.set(true);
    this.service
      .crearInstrumento(req)
      .pipe(finalize(() => this.guardando.set(false)))
      .subscribe({
        next: () => {
          this.mostrarAlta.set(false);
          this.aviso.set(`Instrumento «${req.nombre} v${req.version}» creado con validación pendiente.`);
          this.cargar();
        },
        error: err => {
          const { mensaje, campos } = leerError(err, 'No se pudo crear el instrumento.');
          const lista = Object.entries(campos).map(([campo, m]) => ({ campo, mensaje: m }));
          this.erroresAlta.set(lista.length ? lista : [{ campo: '', mensaje }]);
        }
      });
  }

  private aRequest(i: Instrumento): CrearInstrumentoRequest {
    const claveEscala = new Map(i.escalas.map(e => [e.id, e.clave]));
    return {
      clave: i.clave,
      nombre: i.nombre,
      version: '',
      descripcion: i.descripcion ?? null,
      esDemostracion: i.esDemostracion,
      escalas: i.escalas.map(e => ({
        clave: e.clave,
        nombre: e.nombre,
        tipo: e.tipo,
        direccion: e.direccion,
        opciones: [...e.opciones]
          .sort((a, b) => a.orden - b.orden)
          .map(o => ({ valor: o.valor, etiqueta: o.etiqueta, descripcion: o.descripcion ?? null }))
      })),
      areas: [...i.areas]
        .sort((a, b) => a.orden - b.orden)
        .map(a => ({
          clave: a.clave,
          nombre: a.nombre,
          descripcion: a.descripcion ?? null,
          indicadores: [...a.indicadores]
            .sort((x, y) => x.orden - y.orden)
            .map(ind => ({ clave: ind.clave, descripcion: ind.descripcion, ayuda: ind.ayuda ?? null, escala: claveEscala.get(ind.escalaId) ?? '' }))
        }))
    };
  }
}
