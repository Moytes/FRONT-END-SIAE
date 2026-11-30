/**
 * Etiquetas de seguimiento del tamizaje TEA.
 * El sistema es una herramienta de apoyo pedagógico: no emite diagnósticos ni etiquetas
 * clínicas (Acta de constitución, Fase 3). Los códigos internos (SIN_ALERTA, LEVE, MODERADO,
 * SIGNIFICATIVO) se conservan en la base de datos y solo cambia el texto que ve el usuario.
 */
const ETIQUETAS: Record<string, string> = {
  SIN_ALERTA: 'Sin seguimiento adicional',
  LEVE: 'Seguimiento regular',
  MODERADO: 'Seguimiento cercano',
  SIGNIFICATIVO: 'Seguimiento prioritario'
};

export function etiquetaSeguimientoTea(codigo: string | null | undefined): string {
  if (!codigo) return '—';
  return ETIQUETAS[codigo.toUpperCase()] ?? codigo;
}
