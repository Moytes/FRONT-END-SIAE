import { CanDeactivateFn } from '@angular/router';
import { CambioIndicador, EstadoEvaluacion, TipoEvaluacion } from '../../core/models/avance.models';

/** Etiqueta + símbolo para no comunicar el cambio solo con color. */
export const CAMBIO_INFO: Record<CambioIndicador, { etiqueta: string; simbolo: string; clase: string; ayuda: string }> = {
  AVANCE: {
    etiqueta: 'Avance',
    simbolo: '▲',
    clase: 'cambio-avance',
    ayuda: 'El nivel posterior está en la dirección que el instrumento define como mejora.'
  },
  SIN_CAMBIO_OBSERVABLE: {
    etiqueta: 'Sin cambio observable',
    simbolo: '＝',
    clase: 'cambio-igual',
    ayuda: 'Se registró el mismo nivel en ambos momentos. No equivale a un fracaso.'
  },
  DISMINUCION: {
    etiqueta: 'Disminución',
    simbolo: '▼',
    clase: 'cambio-baja',
    ayuda: 'El nivel posterior está en la dirección contraria a la que el instrumento define como mejora.'
  },
  CAMBIO_SIN_DIRECCION: {
    etiqueta: 'Cambio registrado',
    simbolo: '↔',
    clase: 'cambio-neutro',
    ayuda: 'El nivel cambió, pero el instrumento no define qué dirección es mejora.'
  },
  INFORMACION_INSUFICIENTE: {
    etiqueta: 'Información insuficiente',
    simbolo: '?',
    clase: 'cambio-insuficiente',
    ayuda: 'El indicador no se evaluó o no se registró en alguno de los dos momentos.'
  }
};

export const ESTADO_LABEL: Record<EstadoEvaluacion, string> = {
  BORRADOR: 'Borrador',
  FINALIZADA: 'Finalizada',
  ANULADA: 'Anulada'
};

export const TIPO_LABEL: Record<TipoEvaluacion, string> = {
  INICIAL: 'Inicial',
  POSTERIOR: 'Posterior'
};

export const ROL_LABEL: Record<string, string> = {
  DOCENTE: 'Docente',
  ESPECIALISTA: 'Especialista',
  ADMIN: 'USEBEQ'
};

export function rolLabel(rol: string | null | undefined): string {
  return (rol && ROL_LABEL[rol]) || rol || '—';
}

export const AYUDA = {
  inicial:
    'La evaluación inicial registra el punto de partida del alumno con un instrumento. Debe finalizarse antes de poder registrar una evaluación posterior.',
  posterior:
    'La evaluación posterior se aplica después, con el mismo instrumento y versión que la inicial, para poder compararlas.',
  comparabilidad:
    'Solo se comparan indicadores registrados en ambos momentos con el mismo instrumento y versión. «No evaluado» nunca se cuenta como cero.',
  avanceVsCumplimiento:
    'El avance pedagógico se obtiene comparando evaluaciones. El cumplimiento de actividades indica cuántas se realizaron, pero terminar actividades no significa necesariamente mejorar el aprendizaje.',
  noEvaluado:
    '«No evaluado» indica que el indicador no se aplicó. Es distinto del nivel más bajo y no se interpreta como cero.'
};

/** Mensaje y errores por campo del backend ({ message, errores }) u otros formatos. */
export function leerError(err: any, porDefecto: string): { mensaje: string; campos: Record<string, string> } {
  const body = err?.error;
  if (err?.status === 0) return { mensaje: 'No hay conexión con el servidor. Revise su red e intente de nuevo.', campos: {} };
  if (err?.status === 403)
    return { mensaje: (typeof body?.message === 'string' && body.message) || 'No tiene permiso para esta acción.', campos: {} };
  const mensaje =
    (typeof body === 'string' && body.trim()) ||
    (typeof body?.message === 'string' && body.message) ||
    (typeof body?.data === 'string' && body.data) ||
    porDefecto;
  const campos = body && typeof body.errores === 'object' && body.errores ? (body.errores as Record<string, string>) : {};
  return { mensaje, campos };
}

/** Fecha local de hoy en formato yyyy-MM-dd (para el atributo max de los campos de fecha). */
export function hoyIso(): string {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

export function nuevoId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  // Respaldo para navegadores sin randomUUID.
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/** Componentes con formulario que pueden tener cambios sin guardar. */
export interface ConCambiosSinGuardar {
  tieneCambiosSinGuardar(): boolean;
}

export const confirmarSalidaGuard: CanDeactivateFn<ConCambiosSinGuardar> = component =>
  !component?.tieneCambiosSinGuardar() ||
  confirm('Hay cambios sin guardar en la evaluación. ¿Desea salir y descartarlos?');
