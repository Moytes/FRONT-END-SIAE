import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { UserRole } from '../../core/models/api-models';

export interface AyudaSeccion {
  id: string;
  titulo: string;
  resumen: string;
  pasos: string[];
  nota?: string;
  /** Roles a los que aplica; sin valor = todos los perfiles. */
  roles?: UserRole[];
  /** Enlace opcional dentro del sistema. */
  enlace?: { texto: string; ruta: string };
}

const SECCIONES: AyudaSeccion[] = [
  // ── Evaluaciones ───────────────────────────────────────────────
  {
    id: 'evaluaciones-especialista',
    titulo: 'Evaluaciones del alumno',
    resumen: 'Como especialista puedes registrar evaluaciones psicoeducativas, tamizajes TEA y evaluaciones CIE, y consultar el avance de cada alumno.',
    pasos: [
      'Para una evaluación psicoeducativa, entra a "Nueva Evaluación" en el menú.',
      'Para un tamizaje TEA, entra a "Tamizaje TEA" y responde los indicadores observados.',
      'Para CIE o para ver el historial de un alumno, abre su expediente desde el Panel del Especialista.',
      'Desde el expediente también puedes abrir el avance del alumno y comparar una evaluación inicial con una posterior.'
    ],
    nota: 'El tamizaje TEA es una herramienta de orientación educativa. Sus resultados sirven para dar seguimiento, no son un diagnóstico clínico.',
    roles: [UserRole.ESPECIALISTA],
    enlace: { texto: 'Ir a Nueva Evaluación', ruta: '/especialista/evaluaciones/nueva' }
  },
  {
    id: 'evaluaciones-docente',
    titulo: 'Evaluaciones y avance del alumno',
    resumen: 'Como docente registras evaluaciones pedagógicas de los alumnos de tus grupos y consultas su avance.',
    pasos: [
      'Entra a "Panel Docente" y elige al alumno.',
      'Abre su avance para ver las evaluaciones registradas.',
      'Registra una evaluación inicial y, más adelante, una posterior para comparar el progreso.',
      'Si una evaluación todavía no está finalizada, puedes guardarla y continuar después.'
    ],
    roles: [UserRole.DOCENTE],
    enlace: { texto: 'Ir al Panel Docente', ruta: '/docente' }
  },
  {
    id: 'evaluaciones-admin',
    titulo: 'Instrumentos y consulta de evaluaciones',
    resumen: 'Como administrador gestionas los instrumentos de evaluación y consultas el avance de los alumnos en modo lectura.',
    pasos: [
      'Entra a "Instrumentos de evaluación" para dar de alta o revisar un instrumento.',
      'Desde "Gestión de Alumnos" puedes abrir el avance de un alumno.',
      'La consulta es solo de lectura: no se registran evaluaciones desde este perfil.'
    ],
    roles: [UserRole.ADMIN],
    enlace: { texto: 'Ir a Instrumentos de evaluación', ruta: '/evaluaciones/instrumentos' }
  },
  {
    id: 'evaluaciones-tutor',
    titulo: 'Trabajos y retroalimentación',
    resumen: 'Como tutor o familiar consultas los trabajos de tu hijo o hija y la retroalimentación que dejan docentes y especialistas.',
    pasos: [
      'Entra a "Mis Trabajos" en el menú.',
      'Cada trabajo muestra su retroalimentación cuando ya fue registrada.',
      'Cuando haya retroalimentación nueva recibirás una notificación.'
    ],
    roles: [UserRole.TUTOR],
    enlace: { texto: 'Ir a Mis Trabajos', ruta: '/alumno' }
  },

  // ── Notificaciones ─────────────────────────────────────────────
  {
    id: 'notificaciones',
    titulo: 'Notificaciones',
    resumen: 'Las notificaciones internas te avisan de eventos importantes dentro del sistema.',
    pasos: [
      'Abre el botón "Notificaciones" en la parte superior de cualquier pantalla.',
      'Las nuevas aparecen como "sin leer" y el botón muestra cuántas tienes.',
      'Usa "Marcar como leída" cuando ya las hayas revisado.',
      'Si una notificación tiene un enlace, el botón te lleva directamente a la pantalla relacionada.',
      'Si tienes muchas, usa "Anterior" y "Siguiente" para recorrer el historial.'
    ]
  },

  // ── Chat ───────────────────────────────────────────────────────
  {
    id: 'chat-docente',
    titulo: 'Chat',
    resumen: 'El chat te comunica con especialistas y con las familias de tus alumnos. Cada conversación está ligada a un alumno.',
    pasos: [
      'Entra a "Chat" en el menú.',
      'Usa los filtros "Especialistas" o "Familias" para ver el tipo de conversación.',
      'Para empezar una nueva, elige "Nueva conversación" y busca a la persona o al alumno.',
      'Escribe tu mensaje (máximo 2000 caracteres) y envíalo.'
    ],
    roles: [UserRole.DOCENTE],
    enlace: { texto: 'Ir al Chat', ruta: '/chat' }
  },
  {
    id: 'chat-especialista',
    titulo: 'Chat',
    resumen: 'El chat te comunica con los docentes de los alumnos que atiendes. Cada conversación está ligada a un alumno.',
    pasos: [
      'Entra a "Chat" en el menú.',
      'Busca una conversación por nombre de la persona o del alumno.',
      'Para empezar una nueva, elige "Nueva conversación" y selecciona al contacto.',
      'Escribe tu mensaje (máximo 2000 caracteres) y envíalo.'
    ],
    roles: [UserRole.ESPECIALISTA],
    enlace: { texto: 'Ir al Chat', ruta: '/chat' }
  },
  {
    id: 'chat-tutor',
    titulo: 'Chat',
    resumen: 'El chat te permite hablar con el docente de tu hijo o hija sobre su proceso.',
    pasos: [
      'Entra a "Chat" en el menú.',
      'Abre una conversación existente o elige "Nueva conversación" para escribir al docente.',
      'Escribe tu mensaje (máximo 2000 caracteres) y envíalo.'
    ],
    roles: [UserRole.TUTOR],
    enlace: { texto: 'Ir al Chat', ruta: '/chat' }
  },

  // ── Recuperación de contraseña ─────────────────────────────────
  {
    id: 'recuperar-contrasena',
    titulo: 'Recuperación de contraseña',
    resumen: 'Si olvidaste tu contraseña, puedes restablecerla desde la pantalla de inicio de sesión con un código temporal.',
    pasos: [
      'En la pantalla de inicio de sesión, elige "¿Olvidaste tu contraseña?".',
      'Escribe el correo registrado en tu cuenta y solicita el código.',
      'Escribe el código de 6 dígitos. Solo puede usarse una vez y tiene tiempo límite.',
      'Si el código expira, solicita uno nuevo.',
      'Define tu nueva contraseña y vuelve a iniciar sesión.'
    ],
    nota: 'Si no recuerdas qué correo tienes registrado, pide apoyo al administrador de tu escuela.'
  }
];

@Component({
  selector: 'app-ayuda',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './ayuda.html',
  styleUrl: './ayuda.css'
})
export class Ayuda {
  private readonly auth = inject(AuthService);

  readonly rol = computed(() => Number(this.auth.currentUser()?.role) as UserRole);

  readonly nombrePerfil = computed(() => this.auth.getRoleName());

  /** Solo las secciones que aplican al perfil actual. */
  readonly secciones = computed(() =>
    SECCIONES.filter(s => !s.roles || s.roles.includes(this.rol()))
  );

  ir(id: string): void {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}
