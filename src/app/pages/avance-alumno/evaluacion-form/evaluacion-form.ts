import { Component, ElementRef, HostListener, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { EvaluacionPedagogicaService } from '../../../core/services/evaluacion-pedagogica.service';
import { AuthService } from '../../../services/auth.service';
import {
  ActividadRelacionada,
  AlumnoAvanceContexto,
  Escala,
  EvaluacionDetalle,
  EvaluacionListItem,
  GuardarEvaluacionRequest,
  Indicador,
  Instrumento,
  InstrumentoResumen,
  Respuesta,
  TipoEvaluacion
} from '../../../core/models/avance.models';
import {
  AYUDA,
  ConCambiosSinGuardar,
  ESTADO_LABEL,
  TIPO_LABEL,
  hoyIso,
  leerError,
  nuevoId,
  rolLabel
} from '../avance-shared';

type ModoRespuesta = 'pendiente' | 'valor' | 'no_evaluado';

interface RespuestaForm {
  modo: ModoRespuesta;
  valor: number | null;
  observacion: string;
  evidencia: string;
}

interface FormModel {
  tipo: TipoEvaluacion;
  instrumentoId: number | null;
  evaluacionInicialId: number | null;
  fechaAplicacion: string;
  horaAplicacion: string;
  areaIds: number[];
  contextoAplicacion: string;
  apoyosUtilizados: string;
  observaciones: string;
  justificacionParcial: string;
  actividadIds: number[];
  respuestas: Record<number, RespuestaForm>;
}

/**
 * Formulario de evaluación pedagógica. Modos:
 * - nuevo: registra un borrador (inicial o posterior).
 * - editar: continúa un borrador propio.
 * - consulta: evaluación finalizada/anulada o de otro responsable (solo lectura).
 */
@Component({
  selector: 'app-evaluacion-form',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './evaluacion-form.html',
  styleUrls: ['../avance.css', './evaluacion-form.css']
})
export class EvaluacionForm implements OnInit, ConCambiosSinGuardar {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private location = inject(Location);
  private service = inject(EvaluacionPedagogicaService);
  private auth = inject(AuthService);
  private host = inject(ElementRef<HTMLElement>);

  readonly ayuda = AYUDA;
  readonly estadoLabel = ESTADO_LABEL;
  readonly tipoLabel = TIPO_LABEL;
  readonly rolLabel = rolLabel;
  readonly hoy = hoyIso();

  alumnoId = '';
  evaluacionId: number | null = null;
  private clientRequestId = nuevoId();
  private version = 0;
  private snapshot = '';

  cargando = signal(true);
  sinPermiso = signal(false);
  errorCarga = signal('');
  contexto = signal<AlumnoAvanceContexto | null>(null);
  detalle = signal<EvaluacionDetalle | null>(null);
  instrumentos = signal<InstrumentoResumen[]>([]);
  iniciales = signal<EvaluacionListItem[]>([]);
  instrumento = signal<Instrumento | null>(null);
  actividades = signal<ActividadRelacionada[]>([]);

  guardando = signal(false);
  mensaje = signal<{ tipo: 'ok' | 'error'; texto: string } | null>(null);
  errores = signal<Record<string, string>>({});
  modalAnular = signal(false);
  motivoAnulacion = '';

  form: FormModel = this.formVacio();

  readonly modo = computed<'nuevo' | 'editar' | 'consulta'>(() => {
    const d = this.detalle();
    if (!d) return 'nuevo';
    return d.estado === 'BORRADOR' && d.esPropia && !!this.contexto()?.permisos.puedeRegistrar ? 'editar' : 'consulta';
  });

  get soloLectura(): boolean {
    return this.modo() === 'consulta';
  }

  get responsableNombre(): string {
    const d = this.detalle();
    if (d) return `${d.responsableNombre || '—'} (${rolLabel(d.responsableRol)})`;
    const u = this.auth.currentUser();
    return u ? `${u.name} ${u.fatherLastName} ${u.motherLastName ?? ''}`.trim() : '—';
  }

  ngOnInit(): void {
    this.alumnoId = this.route.snapshot.paramMap.get('id') ?? '';
    const evalParam = this.route.snapshot.paramMap.get('evalId');
    this.evaluacionId = evalParam ? Number(evalParam) : null;

    this.service.getContexto(this.alumnoId).subscribe({
      next: ctx => {
        this.contexto.set(ctx);
        if (this.evaluacionId) this.cargarEvaluacion(this.evaluacionId);
        else this.iniciarNueva(ctx);
      },
      error: err => this.falloCarga(err)
    });
  }

  // ── Carga ────────────────────────────────────────────────────────────────

  private iniciarNueva(ctx: AlumnoAvanceContexto): void {
    if (!ctx.permisos.puedeRegistrar) {
      this.sinPermiso.set(true);
      this.cargando.set(false);
      return;
    }
    const qp = this.route.snapshot.queryParamMap;
    if (qp.get('tipo') === 'POSTERIOR') this.form.tipo = 'POSTERIOR';

    this.service.getInstrumentos(true).subscribe({ next: l => this.instrumentos.set(l), error: () => this.instrumentos.set([]) });
    this.service.getActividadesAlumno(this.alumnoId).subscribe({ next: a => this.actividades.set(a), error: () => this.actividades.set([]) });
    this.service.getInicialesVigentes(this.alumnoId).subscribe({
      next: l => {
        this.iniciales.set(l);
        const inicial = Number(qp.get('inicial'));
        if (this.form.tipo === 'POSTERIOR' && inicial && l.some(i => i.id === inicial)) {
          this.form.evaluacionInicialId = inicial;
          this.alElegirInicial();
        }
        this.cargando.set(false);
        this.marcarLimpio();
      },
      error: err => this.falloCarga(err)
    });
  }

  private cargarEvaluacion(id: number): void {
    this.cargando.set(true);
    this.service.getEvaluacion(id).subscribe({
      next: d => {
        if (d.alumnoId !== this.alumnoId) {
          // La URL mezcla un alumno con la evaluación de otro: no se muestra.
          this.sinPermiso.set(true);
          this.cargando.set(false);
          return;
        }
        this.detalle.set(d);
        this.version = d.version;
        this.service.getInstrumento(d.instrumentoId).subscribe({
          next: instr => {
            this.instrumento.set(instr);
            this.form = this.formDesdeDetalle(d);
            this.cargando.set(false);
            this.marcarLimpio();
          },
          error: err => this.falloCarga(err)
        });
        if (this.modo() === 'editar') {
          this.service.getActividadesAlumno(this.alumnoId).subscribe({ next: a => this.actividades.set(a), error: () => this.actividades.set(d.actividades) });
          if (d.tipo === 'POSTERIOR')
            this.service.getInicialesVigentes(this.alumnoId).subscribe({ next: l => this.iniciales.set(l), error: () => this.iniciales.set([]) });
        } else {
          this.actividades.set(d.actividades);
        }
      },
      error: err => this.falloCarga(err)
    });
  }

  private falloCarga(err: any): void {
    this.cargando.set(false);
    if (err?.status === 403) this.sinPermiso.set(true);
    else if (err?.status === 404) this.errorCarga.set('La evaluación no existe.');
    else this.errorCarga.set(leerError(err, 'No se pudo cargar la evaluación.').mensaje);
  }

  // ── Interacción ──────────────────────────────────────────────────────────

  alCambiarTipo(): void {
    this.form.instrumentoId = null;
    this.form.evaluacionInicialId = null;
    this.form.areaIds = [];
    this.form.respuestas = {};
    this.instrumento.set(null);
  }

  alElegirInstrumento(): void {
    this.form.areaIds = [];
    this.form.respuestas = {};
    this.instrumento.set(null);
    if (!this.form.instrumentoId) return;
    this.service.getInstrumento(this.form.instrumentoId).subscribe({
      next: i => this.instrumento.set(i),
      error: err => this.mensaje.set({ tipo: 'error', texto: leerError(err, 'No se pudo cargar el instrumento.').mensaje })
    });
  }

  /** La posterior usa el instrumento de su inicial y propone las mismas áreas. */
  alElegirInicial(): void {
    this.form.respuestas = {};
    this.instrumento.set(null);
    const ini = this.iniciales().find(i => i.id === this.form.evaluacionInicialId);
    if (!ini) return;
    this.form.instrumentoId = ini.instrumentoId;
    this.service.getInstrumento(ini.instrumentoId).subscribe({
      next: i => this.instrumento.set(i),
      error: err => this.mensaje.set({ tipo: 'error', texto: leerError(err, 'No se pudo cargar el instrumento.').mensaje })
    });
    this.service.getEvaluacion(ini.id).subscribe({ next: d => (this.form.areaIds = [...d.areaIds]), error: () => {} });
  }

  inicialSeleccionada(): EvaluacionListItem | undefined {
    return this.iniciales().find(i => i.id === this.form.evaluacionInicialId);
  }

  toggleArea(id: number, marcado: boolean): void {
    this.form.areaIds = marcado ? [...this.form.areaIds, id] : this.form.areaIds.filter(a => a !== id);
  }

  toggleActividad(id: number, marcado: boolean): void {
    this.form.actividadIds = marcado ? [...this.form.actividadIds, id] : this.form.actividadIds.filter(a => a !== id);
  }

  areasSeleccionadas() {
    const i = this.instrumento();
    return i ? i.areas.filter(a => this.form.areaIds.includes(a.id)) : [];
  }

  escala(ind: Indicador): Escala | undefined {
    return this.instrumento()?.escalas.find(e => e.id === ind.escalaId);
  }

  private static readonly SIN_RESPUESTA: Readonly<RespuestaForm> = Object.freeze({
    modo: 'pendiente', valor: null, observacion: '', evidencia: ''
  });

  /** Solo lectura para la plantilla: no crea entradas (no debe ensuciar el formulario). */
  resp(ind: Indicador): Readonly<RespuestaForm> {
    return this.form.respuestas[ind.id] ?? EvaluacionForm.SIN_RESPUESTA;
  }

  private respEditable(ind: Indicador): RespuestaForm {
    return (this.form.respuestas[ind.id] ??= { modo: 'pendiente', valor: null, observacion: '', evidencia: '' });
  }

  elegirValor(ind: Indicador, valor: number): void {
    const r = this.respEditable(ind);
    r.modo = 'valor';
    r.valor = valor;
  }

  elegirNoEvaluado(ind: Indicador): void {
    const r = this.respEditable(ind);
    r.modo = 'no_evaluado';
    r.valor = null;
  }

  limpiarRespuesta(ind: Indicador): void {
    const r = this.respEditable(ind);
    r.modo = 'pendiente';
    r.valor = null;
  }

  setTexto(ind: Indicador, campo: 'observacion' | 'evidencia', valor: string): void {
    this.respEditable(ind)[campo] = valor;
  }

  etiquetaValor(ind: Indicador): string {
    const r = this.form.respuestas[ind.id];
    if (!r || r.modo === 'pendiente') return 'Sin registrar';
    if (r.modo === 'no_evaluado') return 'No evaluado';
    return this.escala(ind)?.opciones.find(o => o.valor === r.valor)?.etiqueta ?? String(r.valor);
  }

  conteo() {
    const inds = this.areasSeleccionadas().flatMap(a => a.indicadores);
    const r = inds.map(i => this.form.respuestas[i.id]?.modo ?? 'pendiente');
    return {
      total: inds.length,
      evaluados: r.filter(m => m === 'valor').length,
      noEvaluados: r.filter(m => m === 'no_evaluado').length,
      pendientes: r.filter(m => m === 'pendiente').length
    };
  }

  error(campo: string): string | undefined {
    return this.errores()[campo];
  }

  // ── Guardado ─────────────────────────────────────────────────────────────

  guardarBorrador(): void {
    if (this.guardando()) return;
    if (!this.validarLocal()) return;
    this.guardando.set(true);
    this.persistir(() => this.mensaje.set({ tipo: 'ok', texto: 'Borrador guardado.' }));
  }

  finalizar(): void {
    if (this.guardando()) return;
    if (!this.validarLocal()) return;
    const c = this.conteo();
    if (c.pendientes > 0) {
      this.errores.set({ respuestas: `Faltan ${c.pendientes} indicador(es) por registrar. Elija un nivel o marque «No evaluado».` });
      this.enfocarError();
      return;
    }
    if (c.noEvaluados > 0 && !this.form.justificacionParcial.trim()) {
      this.errores.set({ justificacionParcial: `La evaluación es parcial (${c.noEvaluados} no evaluado/s). Justifique por qué.` });
      this.enfocarError();
      return;
    }
    const parcial = c.noEvaluados > 0 ? `\n\nEs una evaluación PARCIAL: ${c.noEvaluados} indicador(es) no evaluados.` : '';
    if (!confirm(`¿Finalizar la evaluación?\n\nUna vez finalizada no podrá editarse; las correcciones se hacen mediante una revisión que conserva la original.${parcial}`))
      return;

    this.guardando.set(true);
    this.persistir(() =>
      this.service
        .finalizar(this.evaluacionId!, this.version)
        .pipe(finalize(() => this.guardando.set(false)))
        .subscribe({
          next: () => {
            this.mensaje.set({ tipo: 'ok', texto: 'Evaluación finalizada.' });
            this.cargarEvaluacion(this.evaluacionId!);
          },
          error: err => this.mostrarError(err, 'No se pudo finalizar la evaluación.')
        }), true);
  }

  /** Crea o actualiza el borrador y luego ejecuta `despues`. */
  private persistir(despues: () => void, mantenerGuardando = false): void {
    const req = this.construirRequest();
    const op = this.evaluacionId ? this.service.actualizar(this.evaluacionId, req) : this.service.crear(req);
    op.subscribe({
      next: r => {
        const eraNueva = !this.evaluacionId;
        this.evaluacionId = r.id;
        this.version = r.version;
        this.errores.set({});
        this.marcarLimpio();
        if (eraNueva) {
          this.location.replaceState(`/alumnos/${this.alumnoId}/evaluaciones/${r.id}`);
          this.service.getEvaluacion(r.id).subscribe({ next: d => this.detalle.set(d) });
        }
        if (!mantenerGuardando) this.guardando.set(false);
        despues();
      },
      error: err => {
        this.guardando.set(false);
        this.mostrarError(err, 'No se pudo guardar la evaluación.');
      }
    });
  }

  confirmarAnulacion(): void {
    if (this.guardando() || !this.evaluacionId) return;
    if (this.motivoAnulacion.trim().length < 10) {
      this.errores.set({ motivo: 'Describa el motivo con al menos 10 caracteres.' });
      return;
    }
    this.guardando.set(true);
    this.service
      .anular(this.evaluacionId, this.version, this.motivoAnulacion.trim())
      .pipe(finalize(() => this.guardando.set(false)))
      .subscribe({
        next: () => {
          this.modalAnular.set(false);
          this.motivoAnulacion = '';
          this.mensaje.set({ tipo: 'ok', texto: 'La evaluación quedó anulada. Se conserva en el historial.' });
          this.cargarEvaluacion(this.evaluacionId!);
        },
        error: err => this.mostrarError(err, 'No se pudo anular la evaluación.')
      });
  }

  abrirAnulacion(): void {
    this.errores.set({});
    this.modalAnular.set(true);
    setTimeout(() => (this.host.nativeElement.querySelector('#motivo-anulacion') as HTMLElement | null)?.focus());
  }

  crearRevision(): void {
    if (this.guardando() || !this.evaluacionId) return;
    if (!confirm('Se creará una revisión en borrador con los mismos datos. Al finalizarla sustituirá a esta evaluación, que se conservará sin cambios en el historial. ¿Continuar?'))
      return;
    this.guardando.set(true);
    this.service
      .crearRevision(this.evaluacionId)
      .pipe(finalize(() => this.guardando.set(false)))
      .subscribe({
        next: r => this.router.navigate(['/alumnos', this.alumnoId, 'evaluaciones', r.id]).then(() => this.recargarDesdeRuta(r.id)),
        error: err => this.mostrarError(err, 'No se pudo crear la revisión.')
      });
  }

  /** Al navegar entre evaluaciones con la misma ruta, el componente se reutiliza. */
  private recargarDesdeRuta(id: number): void {
    this.evaluacionId = id;
    this.mensaje.set({ tipo: 'ok', texto: 'Revisión creada. Corrija lo necesario y finalícela.' });
    this.cargarEvaluacion(id);
  }

  puedeAnular(): boolean {
    const d = this.detalle();
    const p = this.contexto()?.permisos;
    if (!d || !p?.puedeRegistrar || d.estado === 'ANULADA') return false;
    return d.esPropia || (d.estado === 'FINALIZADA' && p.puedeAnularFinalizadas);
  }

  puedeCorregir(): boolean {
    const d = this.detalle();
    const p = this.contexto()?.permisos;
    return !!d && !!p?.puedeRegistrar && d.estado === 'FINALIZADA' && !d.sustituidaPorId && (d.esPropia || p.puedeAnularFinalizadas);
  }

  // ── Validación y utilidades ──────────────────────────────────────────────

  private validarLocal(): boolean {
    const e: Record<string, string> = {};
    if (this.form.tipo === 'INICIAL' && !this.form.instrumentoId) e['instrumentoId'] = 'Seleccione un instrumento.';
    if (this.form.tipo === 'POSTERIOR' && !this.form.evaluacionInicialId)
      e['evaluacionInicialId'] = 'Seleccione la evaluación inicial de referencia.';
    if (!this.form.fechaAplicacion) e['fechaAplicacion'] = 'Indique la fecha de aplicación.';
    else if (this.form.fechaAplicacion > this.hoy) e['fechaAplicacion'] = 'La fecha de aplicación no puede ser futura.';
    const ini = this.inicialSeleccionada();
    if (this.form.tipo === 'POSTERIOR' && ini && this.form.fechaAplicacion && this.form.fechaAplicacion < ini.fechaAplicacion)
      e['fechaAplicacion'] = 'La fecha no puede ser anterior a la de la evaluación inicial.';
    if (!this.form.areaIds.length) e['areaIds'] = 'Seleccione al menos un área a evaluar.';
    this.errores.set(e);
    if (Object.keys(e).length) {
      this.mensaje.set({ tipo: 'error', texto: 'Revise los campos marcados.' });
      this.enfocarError();
      return false;
    }
    this.mensaje.set(null);
    return true;
  }

  private mostrarError(err: any, porDefecto: string): void {
    const { mensaje, campos } = leerError(err, porDefecto);
    this.errores.set(campos);
    this.mensaje.set({ tipo: 'error', texto: err?.status === 409 ? `${mensaje}` : mensaje });
    this.enfocarError();
  }

  private enfocarError(): void {
    setTimeout(() => {
      const el = this.host.nativeElement.querySelector('[aria-invalid="true"], .error-indicador, .aviso-error') as HTMLElement | null;
      el?.focus?.();
      el?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
    });
  }

  private construirRequest(): GuardarEvaluacionRequest {
    const visibles = new Set(this.areasSeleccionadas().flatMap(a => a.indicadores.map(i => i.id)));
    const respuestas: Respuesta[] = Object.entries(this.form.respuestas)
      .map(([id, r]) => ({ id: Number(id), r }))
      .filter(x => visibles.has(x.id) && x.r.modo !== 'pendiente')
      .map(x => ({
        indicadorId: x.id,
        valor: x.r.modo === 'valor' ? x.r.valor : null,
        noEvaluado: x.r.modo === 'no_evaluado',
        observacion: x.r.observacion || null,
        evidencia: x.r.evidencia || null
      }));
    return {
      clientRequestId: this.evaluacionId ? undefined : this.clientRequestId,
      alumnoId: this.alumnoId,
      instrumentoId: this.form.tipo === 'INICIAL' ? this.form.instrumentoId : undefined,
      tipo: this.form.tipo,
      evaluacionInicialId: this.form.tipo === 'POSTERIOR' ? this.form.evaluacionInicialId : null,
      fechaAplicacion: this.form.fechaAplicacion,
      horaAplicacion: this.form.horaAplicacion ? `${this.form.horaAplicacion.slice(0, 5)}:00` : null,
      areaIds: this.form.areaIds,
      contextoAplicacion: this.form.contextoAplicacion || null,
      apoyosUtilizados: this.form.apoyosUtilizados || null,
      observaciones: this.form.observaciones || null,
      justificacionParcial: this.form.justificacionParcial || null,
      actividadIds: this.form.actividadIds,
      respuestas,
      version: this.evaluacionId ? this.version : undefined
    };
  }

  private formVacio(): FormModel {
    return {
      tipo: 'INICIAL',
      instrumentoId: null,
      evaluacionInicialId: null,
      fechaAplicacion: hoyIso(),
      horaAplicacion: '',
      areaIds: [],
      contextoAplicacion: '',
      apoyosUtilizados: '',
      observaciones: '',
      justificacionParcial: '',
      actividadIds: [],
      respuestas: {}
    };
  }

  private formDesdeDetalle(d: EvaluacionDetalle): FormModel {
    const respuestas: Record<number, RespuestaForm> = {};
    for (const r of d.respuestas)
      respuestas[r.indicadorId] = {
        modo: r.noEvaluado ? 'no_evaluado' : 'valor',
        valor: r.noEvaluado ? null : (r.valor ?? null),
        observacion: r.observacion ?? '',
        evidencia: r.evidencia ?? ''
      };
    return {
      tipo: d.tipo,
      instrumentoId: d.instrumentoId,
      evaluacionInicialId: d.evaluacionInicialId ?? null,
      fechaAplicacion: d.fechaAplicacion,
      horaAplicacion: d.horaAplicacion?.slice(0, 5) ?? '',
      areaIds: [...d.areaIds],
      contextoAplicacion: d.contextoAplicacion ?? '',
      apoyosUtilizados: d.apoyosUtilizados ?? '',
      observaciones: d.observaciones ?? '',
      justificacionParcial: d.justificacionParcial ?? '',
      actividadIds: d.actividades.map(a => a.asignacionId),
      respuestas
    };
  }

  private marcarLimpio(): void {
    this.snapshot = JSON.stringify(this.form);
  }

  tieneCambiosSinGuardar(): boolean {
    return !this.soloLectura && !this.cargando() && !this.sinPermiso() && JSON.stringify(this.form) !== this.snapshot;
  }

  @HostListener('window:beforeunload', ['$event'])
  avisarAntesDeSalir(e: BeforeUnloadEvent): void {
    if (this.tieneCambiosSinGuardar()) e.preventDefault();
  }
}
