import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  CIEEvaluationListItem,
  CieCambio,
  CieComparacion,
  CieComparacionSubindicador
} from '../../core/models/api-models';
import { CieService } from '../../core/services/cie.service';
import { CAMBIO_LABEL, NIVELES_AYUDA, mensajeError, momentoLabel } from './cie-shared';

type Filtro = 'TODOS' | CieCambio;

/** Comparación antes/después de dos evaluaciones CIE del mismo alumno y dimensión. */
@Component({
  selector: 'app-cie-comparacion',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './cie-comparacion.html',
  styleUrl: './cie-comparacion.css'
})
export class CieComparacionPage implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private request = 0;
  private cieService = inject(CieService);

  readonly momentoLabel = momentoLabel;
  readonly cambioLabel = CAMBIO_LABEL;

  alumnoId = '';
  despuesId = 0;
  data = signal<CieComparacion | null>(null);
  loading = signal(true);
  error = signal('');
  filtro = signal<Filtro>('TODOS');
  /** Otras evaluaciones de la misma dimensión que se pueden usar como "antes". */
  candidatasAntes = signal<CIEEvaluationListItem[]>([]);

  readonly filtros: { value: Filtro; label: string }[] = [
    { value: 'TODOS', label: 'Todos' },
    { value: 'MEJORO', label: 'Mejoraron' },
    { value: 'EMPEORO', label: 'Retrocedieron' },
    { value: 'SIN_CAMBIO', label: 'Sin cambio' },
    { value: 'SIN_DATO', label: 'Sin dato' }
  ];

  indicadoresFiltrados = computed(() => {
    const d = this.data();
    if (!d) return [];
    const f = this.filtro();
    if (f === 'TODOS') return d.indicadores;
    return d.indicadores
      .map(i => ({ ...i, subindicadores: i.subindicadores.filter(s => s.cambio === f) }))
      .filter(i => i.subindicadores.length);
  });

  ngOnInit(): void {
    this.route.paramMap.subscribe(params => {
      this.alumnoId = params.get('id') || '';
      this.despuesId = Number(params.get('despuesId'));
      const antesId = Number(this.route.snapshot.queryParamMap.get('antesId')) || undefined;
      this.cargar(antesId);
    });
  }

  cargar(antesId?: number): void {
    const request = ++this.request;
    this.loading.set(true);
    this.error.set('');
    this.cieService.compare(this.despuesId, antesId).subscribe({
      next: d => {
        if (request !== this.request) return;
        if (d.alumnoId !== this.alumnoId) {
          this.data.set(null);
          this.error.set('La evaluación no corresponde al alumno de este expediente.');
          this.loading.set(false);
          return;
        }
        this.data.set(d);
        this.loading.set(false);
        this.cargarCandidatas(d);
      },
      error: err => {
        if (request !== this.request) return;
        this.data.set(null);
        this.loading.set(false);
        this.error.set(mensajeError(err, 'No se pudo cargar la comparación.'));
      }
    });
  }

  cambiarAntes(value: string): void {
    const antesId = Number(value);
    this.router.navigate([], { queryParams: { antesId }, replaceUrl: true });
    this.cargar(antesId);
  }

  ayudaLabel(n: number | null | undefined): string {
    if (n === null || n === undefined) return '—';
    return NIVELES_AYUDA.find(x => x.value === n)?.label ?? String(n);
  }

  logradoLabel(v: boolean | null | undefined): string {
    return v === true ? 'Logrado' : v === false ? 'No logrado' : '—';
  }

  fecha(f: string): string {
    return new Date(f.length === 10 ? f + 'T00:00:00' : f).toLocaleDateString('es-MX');
  }

  trackSub(_: number, s: CieComparacionSubindicador): number {
    return s.subindicadorId;
  }

  private cargarCandidatas(d: CieComparacion): void {
    this.cieService.getEvaluations(d.alumnoId, undefined, String(d.dimensionId)).subscribe({
      next: list => this.candidatasAntes.set(
        list.filter(e => e.id !== d.despues.id && e.momento !== 'FINAL' && e.createdAt < d.despues.createdAt)
            .sort((a, b) => a.fecha.localeCompare(b.fecha))),
      error: () => this.candidatasAntes.set([])
    });
  }
}
