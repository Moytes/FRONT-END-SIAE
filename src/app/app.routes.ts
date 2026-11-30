import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { roleGuard } from './core/guards/role.guard';
import { feedbackUnsavedGuard } from './pages/family-feedback/family-feedback';
import { confirmarSalidaGuard } from './pages/avance-alumno/avance-shared';

export const routes: Routes = [
    {
        path: 'login',
        loadComponent: () =>
            import('./features/auth/login/login').then(m => m.Login),
    },
    {
        path: '',
        loadComponent: () =>
            import('./layout/main-layout/main-layout').then(m => m.MainLayout),
        canActivate: [authGuard],
        children: [
            {
                path: '',
                loadComponent: () =>
                    import('./pages/home/home').then(m => m.Home),
                pathMatch: 'full'
            },
            {
                path: 'admin',
                canActivate: [authGuard, roleGuard],
                data: { permission: 'ADMIN' },
                loadComponent: () =>
                    import('./pages/admin-dashboard/admin-dashboard').then(m => m.AdminDashboard)
            },
            {
                path: 'docente',
                canActivate: [roleGuard],
                data: { permission: 'APLICACION' },
                loadComponent: () =>
                    import('./pages/docente-dashboard/docente-dashboard').then(m => m.DocenteDashboard)
            },
            {
                path: 'comunicacion',
                canActivate: [authGuard, roleGuard],
                data: { permission: 'COMUNICACION' },
                loadComponent: () =>
                    import('./pages/comunicacion/comunicacion').then(m => m.Comunicacion)
            },
            {
                path: 'aprendizaje',
                canActivate: [authGuard, roleGuard],
                data: { permission: 'APRENDIZAJE' },
                loadComponent: () =>
                    import('./pages/aprendizaje/aprendizaje').then(m => m.Aprendizaje)
            },
            {
                path: 'psicologia',
                canActivate: [authGuard, roleGuard],
                data: { permission: 'PSICOLOGIA' },
                loadComponent: () =>
                    import('./pages/psicologia/psicologia').then(m => m.Psicologia)
            },
            {
                path: 'especialista',
                canActivate: [roleGuard],
                data: { permission: 'PLAN_ACCION' },
                loadComponent: () =>
                    import('./pages/especialista-dashboard/especialista-dashboard').then(m => m.EspecialistaDashboard)
            },
            {
                path: 'especialista/tea/nuevo',
                canActivate: [roleGuard],
                data: { permission: 'PLAN_ACCION' },
                loadComponent: () =>
                    import('./pages/tea-screening-wizard/tea-screening-wizard').then(m => m.TeaScreeningWizard)
            },
            {
                path: 'especialista/alumnos/:id/expediente',
                canActivate: [roleGuard],
                data: { permission: 'PLAN_ACCION' },
                loadComponent: () =>
                    import('./pages/especialista-expediente/especialista-expediente').then(m => m.EspecialistaExpediente)
            },
            {
                path: 'especialista/alumnos/:id/cie/nueva',
                canActivate: [roleGuard],
                canDeactivate: [confirmarSalidaGuard],
                data: { permission: 'PLAN_ACCION' },
                loadComponent: () => import('./pages/cie-evaluacion/cie-evaluacion').then(m => m.CieEvaluacion)
            },
            {
                path: 'especialista/alumnos/:id/cie/comparar/:despuesId',
                canActivate: [roleGuard],
                data: { permission: 'PLAN_ACCION' },
                loadComponent: () => import('./pages/cie-comparacion/cie-comparacion').then(m => m.CieComparacionPage)
            },
            {
                path: 'especialista/evaluaciones/nueva',
                canActivate: [roleGuard],
                data: { permission: 'PLAN_ACCION' },
                loadComponent: () =>
                    import('./pages/psychoeducational-assessment-wizard/psychoeducational-assessment-wizard')
                        .then(m => m.PsychoeducationalAssessmentWizard)
            },
            {
                path: 'especialista/evaluaciones/:id',
                canActivate: [roleGuard],
                data: { permission: 'PLAN_ACCION' },
                loadComponent: () =>
                    import('./pages/psychoeducational-assessment-wizard/psychoeducational-assessment-wizard')
                        .then(m => m.PsychoeducationalAssessmentWizard)
            },
            // ── Evaluaciones y avance por alumno (fase 3) ──────────────────────
            {
                // Alta y validación de instrumentos (USEBEQ)
                path: 'evaluaciones/instrumentos',
                canActivate: [roleGuard],
                data: { permission: 'GESTION_INSTRUMENTOS' },
                loadComponent: () =>
                    import('./pages/avance-alumno/instrumentos/instrumentos-admin').then(m => m.InstrumentosAdmin)
            },
            {
                path: 'alumnos/:id/avance',
                canActivate: [roleGuard],
                data: { permission: 'AVANCE_CONSULTA' },
                loadComponent: () =>
                    import('./pages/avance-alumno/avance-alumno').then(m => m.AvanceAlumno)
            },
            {
                path: 'alumnos/:id/evaluaciones/nueva',
                canActivate: [roleGuard],
                canDeactivate: [confirmarSalidaGuard],
                data: { permission: 'AVANCE_REGISTRO' },
                loadComponent: () =>
                    import('./pages/avance-alumno/evaluacion-form/evaluacion-form').then(m => m.EvaluacionForm)
            },
            {
                path: 'alumnos/:id/evaluaciones/:evalId/comparacion',
                canActivate: [roleGuard],
                data: { permission: 'AVANCE_CONSULTA' },
                loadComponent: () =>
                    import('./pages/avance-alumno/comparacion/comparacion-avance').then(m => m.ComparacionAvance)
            },
            {
                path: 'alumnos/:id/evaluaciones/:evalId',
                canActivate: [roleGuard],
                canDeactivate: [confirmarSalidaGuard],
                data: { permission: 'AVANCE_CONSULTA' },
                loadComponent: () =>
                    import('./pages/avance-alumno/evaluacion-form/evaluacion-form').then(m => m.EvaluacionForm)
            },
            {
                path: 'alumno',
                canActivate: [authGuard, roleGuard],
                data: { permission: 'PORTAL_ALUMNO' },
                loadComponent: () =>
                    import('./pages/alumno/alumno').then(m => m.AlumnoPage)
            },
            {
                path: 'especialista/alumnos/:id/retroalimentacion',
                canActivate: [roleGuard],
                canDeactivate: [feedbackUnsavedGuard],
                data: { roles: [5] },
                loadComponent: () => import('./pages/family-feedback/family-feedback').then(m => m.FamilyFeedbackPage)
            },
            {
                path: 'retroalimentacion/:feedbackId',
                canActivate: [roleGuard],
                canDeactivate: [feedbackUnsavedGuard],
                data: { roles: [5, 9] },
                loadComponent: () => import('./pages/family-feedback/family-feedback').then(m => m.FamilyFeedbackPage)
            },
            {
                // Ayuda por perfil: el contenido se filtra por rol dentro del componente
                path: 'ayuda',
                loadComponent: () =>
                    import('./pages/ayuda/ayuda').then(m => m.Ayuda)
            },
            {
                path: 'perfil',
                loadComponent: () =>
                    import('./pages/perfil/perfil').then(m => m.Perfil)
            },
            {
                // Chat (RQF06): especialista (5), docente (8) y tutor/padre de familia (9)
                path: 'chat',
                canActivate: [roleGuard],
                data: { roles: [5, 8, 9] },
                loadComponent: () =>
                    import('./pages/chat/chat').then(m => m.ChatPage)
            },
            {
                path: 'actividades/builder',
                canActivate: [roleGuard],
                data: { permission: 'GESTION_ACTIVIDADES' },
                loadComponent: () =>
                    import('./features/activities/activity-builder/activity-builder.component').then(m => m.ActivityBuilderComponent)
            },
            {
                path: 'actividades/engine/:id',
                canActivate: [roleGuard],
                data: { permission: 'APLICACION' },
                loadComponent: () =>
                    import('./features/activities/activity-engine/activity-engine.component').then(m => m.ActivityEngineComponent)
            },
            {
                path: 'reportes',
                canActivate: [roleGuard],
                data: { permission: 'REPORTES' },
                loadComponent: () =>
                    import('./pages/reportes/reportes').then(m => m.Reportes)
            },
            {
                path: 'reportes-especialista',
                canActivate: [roleGuard],
                data: { permission: 'PLAN_ACCION' },
                loadComponent: () =>
                    import('./pages/specialist-reports-mockup/specialist-reports-mockup').then(m => m.SpecialistReportsMockup)
            },
            {
                path: 'gestion-personal',
                canActivate: [authGuard, roleGuard],
                data: { roles: [1] },
                loadComponent: () =>
                    import('./pages/gestion-personal/gestion-personal').then(m => m.GestionPersonal)
            },
            {
                path: 'gestion-user',
                canActivate: [roleGuard],
                data: { permission: 'LECTURA_ALUMNO' },
                loadComponent: () =>
                    import('./pages/gestion-user/gestion-user').then(m => m.GestionUser)
            },
            {
                path: 'gestion-grupos',
                canActivate: [roleGuard],
                data: { permission: 'GESTION_GRUPOS' },
                loadComponent: () =>
                    import('./pages/gestion-grupos/gestion-grupos').then(m => m.GestionGrupos)
            },
            {
                path: 'gestion-escuelas',
                canActivate: [roleGuard],
                data: { permission: 'GESTION_ESCUELAS' },
                loadComponent: () =>
                    import('./pages/gestion-escuelas/gestion-escuelas').then(m => m.GestionEscuelas)
            }
        ]
    },
    {
        path: 'jugar/:id',
        canActivate: [authGuard],
        loadComponent: () =>
            import('./features/student-game-engine/student-game-engine').then(m => m.StudentGameEngineComponent)
    },
    {
        path: '**',
        redirectTo: 'login',
    },
];
