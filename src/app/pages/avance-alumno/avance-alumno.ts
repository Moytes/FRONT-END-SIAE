import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { EvaluacionPedagogicaService } from '../../core/services/evaluacion-pedagogica.service';
import {
  Cobertura,
  EstadoEvaluacion,
  EvaluacionListItem,
  FiltroHistorial,
  Pagina,
  ResumenAvance
} from '../../core/models/avance.models';
import { AYUDA, CAMBIO_INFO, ESTADO_LABEL, TIPO_LABEL, leerError, rolLabel } from './avance-shared';

interface OpcionArea {
  id: number;
  etiqueta: string;
}

/**
 * Expediente de «Evaluaciones y avance» de un alumno: resumen de avance (comparaciones
 * válidas), cumplimiento de actividades en bloque separado e historial de evaluaciones.
 */
@Component({
  selector: 'app-avance-alumno',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './avance-alumno.html',
  styleUrls: ['./avance.css', './avance-alumno.css']
})
export class AvanceAlumno implements OnInit {
  private route = inject(ActivatedRoute);
  private location = inject(Location);
  private service = inject(EvaluacionPedagogicaService);

  readonly ayuda = AYUDA;
  readonly cambioInfo = CAMBIO_INFO;
  readonly estadoLabel = ESTADO_LABEL;
  readonly tipoLabel = TIPO_LABEL;
  readonly rolLabel = rolLabel;
  readonly estados: EstadoEvaluacion[] = ['BORRADOR', 'FINALIZADA', 'ANULADA'];

  alumnoId = '';
  cargando = signal(true);
  sinPermiso = signal(false);
  error = signal('');
  resumen = signal<ResumenAvance | null>(null);

  private paresComparables = signal(new Set<number>());
  errorPares = signal(false);
  historial = signal<Pagina<EvaluacionListItem> | null>(null);
  cargandoHistorial = signal(false);
  errorHistorial = signal('');
  errorFiltro = signal('');
  areas = signal<OpcionArea[]>([]);
  filtro: FiltroHistorial = { desde: '', hasta: '', areaId: null, estado: '', pagina: 1, tamanoPagina: 10 };

  ngOnInit(): void {
    this.alumnoId = this.route.snapshot.paramMap.get('id') ?? '';
    this.cargar();
  }

  volver(): void {
    this.location.back();
  }

  cargar(): void {
    this.cargando.set(true);
    this.error.set('');
    this.sinPermiso.set(false);
    this.service.getResumen(this.alumnoId).subscribe({
      next: r => {
        this.resumen.set(r);
        this.cargando.set(false);
        this.cargarHistorial();
        this.cargarAreas();
        this.cargarPares();
      },
      error: err => {
        this.cargando.set(false);
        if (err?.status === 403) this.sinPermiso.set(true);
        else this.error.set(leerError(err, 'No se pudo cargar el avance del alumno.').mensaje);
      }
    });
  }

  cargarHistorial(): void {
    this.cargandoHistorial.set(true);
    this.errorHistorial.set('');
    this.service.getHistorial(this.alumnoId, this.filtro).subscribe({
      next: p => {
        this.historial.set(p);
        this.cargandoHistorial.set(false);
      },
      error: err => {
        this.cargandoHistorial.set(false);
        this.errorHistorial.set(leerError(err, 'No se pudo cargar el historial.').mensaje);
      }
    });
  }

  /** Opciones del filtro por área: «Instrumento · Área» de los instrumentos existentes. */
  private cargarAreas(): void {
    this.service.getInstrumentos(false).subscribe({
      next: lista => {
        if (!lista.length) return;
        forkJoin(lista.map(i => this.service.getInstrumento(i.id))).subscribe({
          next: instrumentos =>
            this.areas.set(
              instrumentos.flatMap(i =>
                i.areas.map(a => ({ id: a.id, etiqueta: `${a.nombre} — ${i.nombre} v${i.version}` }))
              )
            ),
          error: () => this.areas.set([])
        });
      },
      error: () => this.areas.set([])
    });
  }

  aplicarFiltro(): void {
    this.errorFiltro.set('');
    if (this.filtro.desde && this.filtro.hasta && this.filtro.desde > this.filtro.hasta) {
      this.errorFiltro.set('La fecha «hasta» debe ser igual o posterior a «desde».');
      return;
    }
    this.filtro.pagina = 1;
    this.cargarHistorial();
  }

  limpiarFiltro(): void {
    this.filtro = { desde: '', hasta: '', areaId: null, estado: '', pagina: 1, tamanoPagina: 10 };
    this.errorFiltro.set('');
    this.cargarHistorial();
  }

  irAPagina(p: number): void {
    this.filtro.pagina = p;
    this.cargarHistorial();
  }

  totalPaginas(): number {
    const h = this.historial();
    return h ? Math.max(1, Math.ceil(h.total / h.tamanoPagina)) : 1;
  }

  puedeContinuar(e: EvaluacionListItem): boolean {
    return e.estado === 'BORRADOR' && e.esPropia && !!this.resumen()?.permisos.puedeRegistrar;
  }

  cargarPares(): void {
    this.errorPares.set(false);
    this.paresComparables.set(new Set());
    this.service.getPares(this.alumnoId).subscribe({
      next: pares => this.paresComparables.set(new Set(pares.map(par => par.posteriorId))),
      error: () => this.errorPares.set(true)
    });
  }

  puedeComparar(e: EvaluacionListItem): boolean {
    return this.paresComparables().has(e.id);
  }

  /** Texto accesible con todos los conteos de una cobertura. */
  describirCobertura(c: Cobertura): string {
    return (
      `${c.indicadoresComparables} de ${c.indicadoresTotales} indicadores comparables: ` +
      `${c.avance} con avance, ${c.sinCambio} sin cambio observable, ${c.disminucion} con disminución, ` +
      `${c.cambioSinDireccion} con cambio sin dirección definida y ${c.informacionInsuficiente} con información insuficiente.`
    );
  }

  /** Ancho relativo para la barra visual (decorativa; los valores van en texto). */
  ancho(valor: number, c: Cobertura): string {
    return c.indicadoresTotales ? `${(valor / c.indicadoresTotales) * 100}%` : '0%';
  }
}
