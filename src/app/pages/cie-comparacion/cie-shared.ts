import { CieCambio, CieMomento } from '../../core/models/api-models';

/** Momentos de una evaluación CIE para el antes/después. */
export const CIE_MOMENTOS: { value: CieMomento; label: string; hint: string }[] = [
  { value: 'INICIAL', label: 'Inicial (antes)', hint: 'Punto de partida del alumno.' },
  { value: 'SEGUIMIENTO', label: 'Seguimiento', hint: 'Revisión intermedia; se compara con la inicial.' },
  { value: 'FINAL', label: 'Final (después)', hint: 'Cierre de la intervención; se compara con la inicial.' }
];

/** Nivel de ayuda: un número menor significa que el alumno necesitó menos apoyo. */
export const NIVELES_AYUDA: { value: number; label: string }[] = [
  { value: 0, label: '0 · Sin ayuda' },
  { value: 1, label: '1 · Mínima' },
  { value: 2, label: '2 · Moderada' },
  { value: 3, label: '3 · Alta' },
  { value: 4, label: '4 · Total' }
];

export function momentoLabel(m: CieMomento | string | undefined | null): string {
  return CIE_MOMENTOS.find(x => x.value === m)?.label ?? (m || '—');
}

export const CAMBIO_LABEL: Record<CieCambio, string> = {
  MEJORO: 'Mejoró',
  EMPEORO: 'Retrocedió',
  SIN_CAMBIO: 'Sin cambio',
  SIN_DATO: 'Sin dato'
};

/**
 * Los controladores de backend-reportes responden BadRequest("texto") con el mensaje como
 * cuerpo plano; otros endpoints envuelven el error en { message } o { data }.
 */
export function mensajeError(err: any, porDefecto: string): string {
  const e = err?.error;
  if (typeof e === 'string' && e.trim()) return e;
  return e?.message || (typeof e?.data === 'string' ? e.data : '') || porDefecto;
}
