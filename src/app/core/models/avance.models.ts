// Evaluaciones y avance por alumno (fase 3). Espejo de los DTOs de
// backend-reportes/Models/Dto/EvaluacionPedagogicaDtos.cs.

export type TipoEvaluacion = 'INICIAL' | 'POSTERIOR';
export type EstadoEvaluacion = 'BORRADOR' | 'FINALIZADA' | 'ANULADA';
export type TipoEscala = 'ORDINAL' | 'DICOTOMICA' | 'NOMINAL' | 'INTERVALO';
export type DireccionEscala = 'MAYOR_ES_MEJOR' | 'MENOR_ES_MEJOR' | 'SIN_DIRECCION';
export type CambioIndicador =
  | 'AVANCE'
  | 'SIN_CAMBIO_OBSERVABLE'
  | 'DISMINUCION'
  | 'CAMBIO_SIN_DIRECCION'
  | 'INFORMACION_INSUFICIENTE';
export type EstadoValor = 'REGISTRADO' | 'NO_EVALUADO' | 'SIN_REGISTRO';

export interface InstrumentoResumen {
  id: number;
  clave: string;
  nombre: string;
  version: string;
  descripcion?: string | null;
  estadoValidacion: 'PENDIENTE' | 'VALIDADO' | 'RETIRADO';
  notaValidacion?: string | null;
  esDemostracion: boolean;
  disponible: boolean;
  validadoEn?: string | null;
  evaluacionesRegistradas?: number;
}

export interface OpcionEscala {
  escalaId: number;
  valor: number;
  etiqueta: string;
  descripcion?: string | null;
  orden: number;
}

export interface Escala {
  id: number;
  clave: string;
  nombre: string;
  tipo: TipoEscala;
  direccion: DireccionEscala;
  opciones: OpcionEscala[];
}

export interface Indicador {
  id: number;
  areaId: number;
  escalaId: number;
  clave: string;
  descripcion: string;
  ayuda?: string | null;
  orden: number;
}

export interface AreaInstrumento {
  id: number;
  clave: string;
  nombre: string;
  descripcion?: string | null;
  orden: number;
  indicadores: Indicador[];
}

export interface Instrumento extends InstrumentoResumen {
  areas: AreaInstrumento[];
  escalas: Escala[];
}

export interface AlumnoContexto {
  id: string;
  nombreCompleto: string;
  escuelaNombre?: string | null;
  grupo?: string | null;
}

export interface PermisosAvance {
  puedeConsultar: boolean;
  puedeRegistrar: boolean;
  puedeAnularFinalizadas: boolean;
}

export interface AlumnoAvanceContexto {
  alumno: AlumnoContexto;
  permisos: PermisosAvance;
}

export interface EvaluacionListItem {
  id: number;
  tipo: TipoEvaluacion;
  estado: EstadoEvaluacion;
  fechaAplicacion: string;
  horaAplicacion?: string | null;
  instrumentoId: number;
  instrumentoNombre: string;
  instrumentoVersion: string;
  instrumentoDemostracion: boolean;
  areas: string[];
  responsableId: string;
  responsableNombre?: string | null;
  responsableRol: string;
  esParcial: boolean;
  evaluacionInicialId?: number | null;
  revisionDeId?: number | null;
  sustituidaPorId?: number | null;
  esPropia: boolean;
}

export interface Pagina<T> {
  items: T[];
  total: number;
  pagina: number;
  tamanoPagina: number;
}

export interface FiltroHistorial {
  desde?: string;
  hasta?: string;
  areaId?: number | null;
  estado?: EstadoEvaluacion | '';
  pagina?: number;
  tamanoPagina?: number;
}

export interface Respuesta {
  indicadorId: number;
  valor?: number | null;
  noEvaluado: boolean;
  observacion?: string | null;
  evidencia?: string | null;
}

export interface ActividadRelacionada {
  asignacionId: number;
  titulo: string;
  estado?: string | null;
  fechaAsignacion?: string | null;
  fechaCompletado?: string | null;
}

export interface EvaluacionDetalle {
  id: number;
  alumnoId: string;
  instrumentoId: number;
  tipo: TipoEvaluacion;
  estado: EstadoEvaluacion;
  fechaAplicacion: string;
  horaAplicacion?: string | null;
  evaluacionInicialId?: number | null;
  revisionDeId?: number | null;
  sustituidaPorId?: number | null;
  responsableId: string;
  responsableNombre?: string | null;
  responsableRol: string;
  contextoAplicacion?: string | null;
  apoyosUtilizados?: string | null;
  observaciones?: string | null;
  esParcial: boolean;
  justificacionParcial?: string | null;
  version: number;
  creadoEn: string;
  actualizadoEn?: string | null;
  finalizadoEn?: string | null;
  anuladoEn?: string | null;
  motivoAnulacion?: string | null;
  areaIds: number[];
  respuestas: Respuesta[];
  actividades: ActividadRelacionada[];
  esPropia: boolean;
}

export interface GuardarEvaluacionRequest {
  clientRequestId?: string;
  alumnoId?: string;
  instrumentoId?: number | null;
  tipo?: TipoEvaluacion;
  evaluacionInicialId?: number | null;
  fechaAplicacion: string;
  horaAplicacion?: string | null;
  areaIds: number[];
  contextoAplicacion?: string | null;
  apoyosUtilizados?: string | null;
  observaciones?: string | null;
  justificacionParcial?: string | null;
  actividadIds: number[];
  respuestas: Respuesta[];
  version?: number;
}

export interface ResultadoEscritura {
  id: number;
  version: number;
  duplicado?: boolean;
}

export interface ParComparable {
  inicialId: number;
  inicialFecha: string;
  posteriorId: number;
  posteriorFecha: string;
  instrumentoId: number;
  instrumentoNombre: string;
  instrumentoVersion: string;
}

export interface Cobertura {
  indicadoresTotales: number;
  indicadoresComparables: number;
  avance: number;
  sinCambio: number;
  disminucion: number;
  cambioSinDireccion: number;
  informacionInsuficiente: number;
}

export interface ValorComparado {
  estado: EstadoValor;
  valor?: number | null;
  etiqueta?: string | null;
  posicion?: number | null;
  observacion?: string | null;
  evidencia?: string | null;
}

export interface ComparacionIndicador {
  indicadorId: number;
  clave: string;
  descripcion: string;
  tipoEscala: TipoEscala;
  direccion: DireccionEscala;
  inicial: ValorComparado;
  posterior: ValorComparado;
  cambio: CambioIndicador;
  diferencia?: number | null;
  motivo?: string | null;
}

export interface ComparacionArea {
  areaId: number;
  nombre: string;
  evaluadaEnInicial: boolean;
  evaluadaEnPosterior: boolean;
  cobertura: Cobertura;
  indicadores: ComparacionIndicador[];
}

export interface EvaluacionComparada {
  id: number;
  fechaAplicacion: string;
  horaAplicacion?: string | null;
  responsableNombre?: string | null;
  responsableRol: string;
  contextoAplicacion?: string | null;
  apoyosUtilizados?: string | null;
  observaciones?: string | null;
  esParcial: boolean;
  justificacionParcial?: string | null;
}

export interface Interpretacion {
  id: number;
  texto: string;
  autorId: string;
  autorNombre?: string | null;
  autorRol: string;
  creadoEn: string;
}

export interface Comparacion {
  alumno: AlumnoContexto;
  instrumento: InstrumentoResumen;
  inicial: EvaluacionComparada;
  posterior: EvaluacionComparada;
  notaRevision?: string | null;
  cobertura: Cobertura;
  areas: ComparacionArea[];
  interpretaciones: Interpretacion[];
  actividadesRelacionadas: ActividadRelacionada[];
  avisoCausalidad: string;
  avisoValidacion?: string | null;
}

export interface PuntoEvolucion {
  inicialId: number;
  posteriorId: number;
  posteriorFecha: string;
  cobertura: Cobertura;
}

export interface EvolucionArea {
  areaId: number;
  nombre: string;
  puntos: PuntoEvolucion[];
}

export interface IndicadorPendiente {
  indicadorId: number;
  clave: string;
  descripcion: string;
  areaNombre: string;
  motivo: string;
}

export interface ResumenInstrumento {
  instrumento: InstrumentoResumen;
  ultimaComparacion?: ParComparable | null;
  cobertura?: Cobertura | null;
  evolucionPorArea: EvolucionArea[];
  indicadoresPendientes: IndicadorPendiente[];
}

export interface CumplimientoActividades {
  asignadas: number;
  pendientes: number;
  enProgreso: number;
  completadas: number;
  evaluadas: number;
}

export interface ResumenAvance {
  alumno: AlumnoContexto;
  permisos: PermisosAvance;
  evaluacionesFinalizadas: number;
  borradores: number;
  porInstrumento: ResumenInstrumento[];
  cumplimientoActividades: CumplimientoActividades;
  notaSeparacion: string;
}

// ── Administración de instrumentos ─────────────────────────────────────────

export interface CrearInstrumentoRequest {
  clave: string;
  nombre: string;
  version: string;
  descripcion?: string | null;
  esDemostracion: boolean;
  escalas: {
    clave: string;
    nombre: string;
    tipo: TipoEscala;
    direccion: DireccionEscala;
    opciones: { valor: number; etiqueta: string; descripcion?: string | null }[];
  }[];
  areas: {
    clave: string;
    nombre: string;
    descripcion?: string | null;
    indicadores: { clave: string; descripcion: string; ayuda?: string | null; escala: string }[];
  }[];
}

export interface InstrumentoHistorial {
  accion: string;
  usuarioNombre?: string | null;
  usuarioRol?: string | null;
  fecha: string;
  detalle?: string | null;
}
