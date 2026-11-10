import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { EvaluacionPedagogicaService } from '../../../core/services/evaluacion-pedagogica.service';
import {
  AlumnoAvanceContexto,
  CambioIndicador,
  Cobertura,
  Comparacion,
  ComparacionIndicador,
  ParComparable,
  ValorComparado
} from '../../../core/models/avance.models';
import { AYUDA, CAMBIO_INFO, leerError, rolLabel } from '../avance-shared';

/** C. Comparación antes/después de una evaluación posterior con su inicial. */
@Component({
  selector: 'app-comparacion-avance',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './comparacion-avance.html',
  styleUrls: ['../avance.css', './comparacion-avance.css']
})
export class ComparacionAvance implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private service = inject(EvaluacionPedagogicaService);

  readonly cambioInfo = CAMBIO_INFO;
  readonly ayuda = AYUDA;
  readonly rolLabel = rolLabel;
  readonly cambios: CambioIndicador[] = [
    'AVANCE', 'SIN_CAMBIO_OBSERVABLE', 'DISMINUCION', 'CAMBIO_SIN_DIRECCION', 'INFORMACION_INSUFICIENTE'
  ];

  alumnoId = '';
  posteriorId = 0;
  cargando = signal(true);
  sinPermiso = signal(false);
  error = signal('');
  comparacion = signal<Comparacion | null>(null);
  contexto = signal<AlumnoAvanceContexto | null>(null);
  pares = signal<ParComparable[]>([]);

  textoInterpretacion = '';
  guardando = signal(false);
  errorInterpretacion = signal('');
  okInterpretacion = signal('');

  ngOnInit(): void {
    this.alumnoId = this.route.snapshot.paramMap.get('id') ?? '';
    this.route.paramMap.subscribe(p => {
      this.posteriorId = Number(p.get('evalId'));
      this.cargar();
    });
    this.service.getContexto(this.alumnoId).subscribe({ next: c => this.contexto.set(c), error: () => {} });
    this.service.getPares(this.alumnoId).subscribe({ next: p => this.pares.set(p), error: () => this.pares.set([]) });
  }

  cargar(): void {
    this.cargando.set(true);
    this.error.set('');
    this.service.getComparacion(this.posteriorId).subscribe({
      next: c => {
        if (c.alumno.id !== this.alumnoId) {
          this.sinPermiso.set(true);
        } else {
          this.comparacion.set(c);
        }
        this.cargando.set(false);
      },
      error: err => {
        this.cargando.set(false);
        if (err?.status === 403) this.sinPermiso.set(true);
        else this.error.set(leerError(err, 'No se pudo cargar la comparación.').mensaje);
      }
    });
  }

  elegirPar(posteriorId: number): void {
    if (posteriorId && posteriorId !== this.posteriorId)
      this.router.navigate(['/alumnos', this.alumnoId, 'evaluaciones', posteriorId, 'comparacion']);
  }

  conteoDe(c: Cobertura, k: CambioIndicador): number {
    switch (k) {
      case 'AVANCE': return c.avance;
      case 'SIN_CAMBIO_OBSERVABLE': return c.sinCambio;
      case 'DISMINUCION': return c.disminucion;
      case 'CAMBIO_SIN_DIRECCION': return c.cambioSinDireccion;
      default: return c.informacionInsuficiente;
    }
  }

  valor(v: ValorComparado): string {
    if (v.estado === 'NO_EVALUADO') return 'No evaluado';
    if (v.estado === 'SIN_REGISTRO') return 'Sin registro';
    return v.etiqueta ?? String(v.valor);
  }

  /** Descripción completa para lectores de pantalla. */
  describir(i: ComparacionIndicador): string {
    const info = this.cambioInfo[i.cambio];
    return `${i.clave}: de «${this.valor(i.inicial)}» a «${this.valor(i.posterior)}». ${info.etiqueta}.` +
      (i.motivo ? ` ${i.motivo}` : '');
  }

  direccionTexto(d: string): string {
    return d === 'MAYOR_ES_MEJOR'
      ? 'Un nivel más alto en la escala es mejora.'
      : d === 'MENOR_ES_MEJOR'
        ? 'Un nivel más bajo en la escala es mejora (p. ej., menos apoyo).'
        : 'El instrumento no define qué dirección es mejora.';
  }

  guardarInterpretacion(): void {
    if (this.guardando()) return;
    this.errorInterpretacion.set('');
    this.okInterpretacion.set('');
    if (!this.textoInterpretacion.trim()) {
      this.errorInterpretacion.set('Escriba la interpretación pedagógica.');
      return;
    }
    this.guardando.set(true);
    this.service
      .agregarInterpretacion(this.posteriorId, this.textoInterpretacion.trim())
      .pipe(finalize(() => this.guardando.set(false)))
      .subscribe({
        next: () => {
          this.textoInterpretacion = '';
          this.okInterpretacion.set('Interpretación registrada.');
          this.cargar();
        },
        error: err => this.errorInterpretacion.set(leerError(err, 'No se pudo guardar la interpretación.').mensaje)
      });
  }
}
