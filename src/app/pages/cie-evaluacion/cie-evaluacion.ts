import { CommonModule } from '@angular/common';
import { Component, HostListener, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Observable, map, of, tap } from 'rxjs';
import {
  CIEDimensionCatalog,
  CIEEvaluationListItem,
  CieMomento,
  CieRespuestaInput,
  SchoolYear
} from '../../core/models/api-models';
import { CatalogService } from '../../core/services/catalog.service';
import { CieService } from '../../core/services/cie.service';
import { ExpedienteService } from '../../core/services/expediente.service';
import { CIE_MOMENTOS, NIVELES_AYUDA, mensajeError } from '../cie-comparacion/cie-shared';

/**
 * Captura de una evaluación CIE de un alumno en una dimensión, marcada como INICIAL (antes),
 * SEGUIMIENTO o FINAL (después). Las de seguimiento/final se ligan a una evaluación base para
 * poder compararlas.
 */
@Component({
  selector: 'app-cie-evaluacion',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './cie-evaluacion.html',
  styleUrl: './cie-evaluacion.css'
})
export class CieEvaluacion implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private cieService = inject(CieService);
  private catalogService = inject(CatalogService);
  private requestId = crypto.randomUUID();
  private saved = '';
  private expedienteService = inject(ExpedienteService);

  readonly momentos = CIE_MOMENTOS;
  readonly nivelesAyuda = NIVELES_AYUDA;

  alumnoId = '';
  alumnoNombre = signal('');
  schoolYears = signal<SchoolYear[]>([]);
  dimensiones = signal<CIEDimensionCatalog[]>([]);
  evaluacionesAlumno = signal<CIEEvaluationListItem[]>([]);
  loading = signal(true);
  saving = signal(false);
  error = signal('');

  cicloId = signal('');
  dimensionId = signal<number | null>(null);
  momento = signal<CieMomento>('INICIAL');
  /** null = que el backend elija la INICIAL más reciente. */
  baseId = signal<number | null>(null);
  observaciones = signal('');

  /** Id ya creado en el backend: si fallan las respuestas, reintentar no duplica la evaluación. */
  creadaId = signal<number | null>(null);

  /** Respuestas por subindicador; se recrea al cambiar de dimensión. */
  respuestas = signal<Record<number, CieRespuestaInput>>({});

  dimension = computed(() => this.dimensiones().find(d => d.id === this.dimensionId()) ?? null);

  /** Evaluaciones que pueden ser base: misma dimensión y que no sean FINAL. */
  basesDisponibles = computed(() =>
    this.evaluacionesAlumno().filter(e => e.dimensionId === this.dimensionId() && e.momento !== 'FINAL'));

  /** Hay una INICIAL a la que el backend pueda ligar automáticamente. */
  hayInicial = computed(() => this.basesDisponibles().some(e => e.momento === 'INICIAL'));

  totalSubindicadores = computed(() =>
    (this.dimension()?.indicadores ?? []).reduce((n, i) => n + i.subindicadores.length, 0));

  contestados = computed(() =>
    Object.values(this.respuestas()).filter(r => r.logrado !== null || r.nivelAyuda !== null).length);

  puedeGuardar = computed(() => {
    if (this.saving() || !this.alumnoNombre() || !this.cicloId() || !this.dimensionId()) return false;
    if (this.momento() !== 'INICIAL' && this.baseId() === null && !this.hayInicial()) return false;
    return this.contestados() > 0;
  });

  ngOnInit(): void {
    this.alumnoId = this.route.snapshot.paramMap.get('id') || '';
    const dimParam = Number(this.route.snapshot.queryParamMap.get('dimensionId'));
    const momentoParam = this.route.snapshot.queryParamMap.get('momento') as CieMomento | null;
    if (momentoParam && CIE_MOMENTOS.some(m => m.value === momentoParam)) this.momento.set(momentoParam);

    this.catalogService.getSchoolYears(true).subscribe({ next: years => {
      this.schoolYears.set(years);
      const active = years.find(y => y.isActive || y.activo) || years[0];
      if (active) this.cicloId.set(active.id);
    }, error: () => this.error.set('No se pudieron cargar los ciclos escolares.') });

    this.expedienteService.getExpediente(this.alumnoId).subscribe({
      next: exp => this.alumnoNombre.set(exp.alumno.nombreCompleto),
      error: () => { this.alumnoNombre.set(''); this.error.set('No se pudo acceder al expediente del alumno.'); }
    });

    this.cieService.getEvaluations(this.alumnoId).subscribe({
      next: list => this.evaluacionesAlumno.set(list),
      error: () => this.evaluacionesAlumno.set([])
    });

    this.cieService.getDimensions().subscribe({
      next: dims => {
        this.dimensiones.set(dims);
        if (!dims.length) this.error.set('No hay catálogo CIE cargado.');
        else this.selectDimension(dims.some(d => d.id === dimParam) ? dimParam : dims[0].id);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('No se pudo cargar el catálogo CIE.');
        this.loading.set(false);
      }
    });
  }

  selectDimension(id: number): void {
    if (this.contestados() > 0 && !confirm('¿Cambiar la dimensión y descartar las respuestas actuales?')) return;
    this.dimensionId.set(Number(id));
    this.baseId.set(null);
    const nuevas: Record<number, CieRespuestaInput> = {};
    for (const ind of this.dimension()?.indicadores ?? []) {
      for (const sub of ind.subindicadores) {
        nuevas[sub.id] = { subindicadorId: sub.id, logrado: null, nivelAyuda: null };
      }
    }
    this.respuestas.set(nuevas);
    this.saved = JSON.stringify(nuevas);
  }

  selectMomento(m: CieMomento): void {
    this.momento.set(m);
    if (m === 'INICIAL') this.baseId.set(null);
  }

  logradoValue(subId: number): '' | 'true' | 'false' {
    const v = this.respuestas()[subId]?.logrado;
    return v === null || v === undefined ? '' : v ? 'true' : 'false';
  }

  setLogrado(subId: number, value: string): void {
    this.patch(subId, { logrado: value === '' ? null : value === 'true' });
  }

  setAyuda(subId: number, value: string): void {
    this.patch(subId, { nivelAyuda: value === '' ? null : Number(value) });
  }

  setObservacion(subId: number, value: string): void {
    this.patch(subId, { observacion: value });
  }

  marcarIndicador(indicadorId: number, logrado: boolean): void {
    const ind = this.dimension()?.indicadores.find(i => i.id === indicadorId);
    if (!ind) return;
    const copia = { ...this.respuestas() };
    for (const sub of ind.subindicadores) copia[sub.id] = { ...copia[sub.id], logrado };
    this.respuestas.set(copia);
  }

  etiquetaBase(e: CIEEvaluationListItem): string {
    const m = CIE_MOMENTOS.find(x => x.value === e.momento)?.label ?? e.momento;
    return `${m} · ${new Date(e.fecha + 'T00:00:00').toLocaleDateString('es-MX')} (#${e.id})`;
  }

  guardar(): void {
    if (!this.puedeGuardar()) return;
    this.saving.set(true);
    this.error.set('');

    const items = Object.values(this.respuestas())
      .filter(r => r.logrado !== null || r.nivelAyuda !== null)
      .map(r => ({ ...r, observacion: r.observacion?.trim() || undefined }));

    const momento = this.momento();
    const yaCreada = this.creadaId();
    const crear$: Observable<number> = yaCreada !== null
      ? of(yaCreada)
      : this.cieService.createEvaluation({
          alumnoId: this.alumnoId,
          cicloId: Number(this.cicloId()),
          dimensionId: this.dimensionId()!,
          observaciones: this.observaciones().trim() || undefined,
          momento,
          evaluacionBaseId: momento === 'INICIAL' ? null : this.baseId(),
          clientRequestId: this.requestId,
          respuestas: items
        }).pipe(
          map(res => Number(res.data)),
          tap(id => this.creadaId.set(id))
        );

    crear$.subscribe({
      next: id => {
        this.saving.set(false);
        this.saved = JSON.stringify(this.respuestas());
        this.observaciones.set('');
        if (momento === 'INICIAL') {
          this.router.navigate(['/especialista/alumnos', this.alumnoId, 'expediente']);
        } else {
          this.router.navigate(['/especialista/alumnos', this.alumnoId, 'cie', 'comparar', id]);
        }
      },
      error: err => {
        this.saving.set(false);
        this.error.set(mensajeError(err, 'No se pudo guardar la evaluación CIE.'));
      }
    });
  }

  @HostListener('window:beforeunload', ['$event'])
  beforeUnload(event: BeforeUnloadEvent): void {
    if (this.tieneCambiosSinGuardar()) event.preventDefault();
  }

  tieneCambiosSinGuardar(): boolean {
    return this.observaciones().trim().length > 0 || (this.contestados() > 0 && JSON.stringify(this.respuestas()) !== this.saved);
  }

  private patch(subId: number, cambios: Partial<CieRespuestaInput>): void {
    this.respuestas.update(r => ({ ...r, [subId]: { ...r[subId], ...cambios } }));
  }
}
