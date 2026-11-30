import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Ayuda } from './ayuda';
import { AuthService } from '../../services/auth.service';
import { UserRole } from '../../core/models/api-models';
import { routes } from '../../app.routes';

describe('Ayuda (/ayuda)', () => {
  function setup(role: UserRole, roleName: string) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            currentUser: () => ({ id: 'u1', role }),
            getRoleName: () => roleName
          }
        }
      ]
    });
    const fixture = TestBed.createComponent(Ayuda);
    fixture.detectChanges();
    return { fixture, component: fixture.componentInstance };
  }

  it('muestra la guía filtrada para el perfil DOCENTE', () => {
    const { fixture, component } = setup(UserRole.DOCENTE, 'Docente');
    const ids = component.secciones().map(s => s.id);
    expect(ids).toEqual(['evaluaciones-docente', 'notificaciones', 'chat-docente', 'recuperar-contrasena']);
    const texto = fixture.nativeElement.textContent as string;
    expect(texto).toContain('Docente');
    expect(texto).toContain('Ir al Panel Docente');
    expect(texto).toContain('Ir al Chat');
    expect(texto).not.toContain('Instrumentos de evaluación');
  });

  it('muestra la guía y nota de tamizaje TEA para el perfil ESPECIALISTA', () => {
    const { fixture, component } = setup(UserRole.ESPECIALISTA, 'Especialista en Aprendizaje');
    const ids = component.secciones().map(s => s.id);
    expect(ids).toEqual(['evaluaciones-especialista', 'notificaciones', 'chat-especialista', 'recuperar-contrasena']);
    const texto = fixture.nativeElement.textContent as string;
    expect(texto).toContain('no son un diagnóstico clínico');
    expect(texto).toContain('Ir a Nueva Evaluación');
  });

  it('muestra solo gestión de instrumentos, notificaciones y recuperación para ADMIN', () => {
    const { fixture, component } = setup(UserRole.ADMIN, 'Administrador');
    const ids = component.secciones().map(s => s.id);
    expect(ids).toEqual(['evaluaciones-admin', 'notificaciones', 'recuperar-contrasena']);
    expect(fixture.nativeElement.textContent).toContain('Ir a Instrumentos de evaluación');
  });

  it('muestra trabajos, notificaciones, chat y recuperación para el perfil TUTOR', () => {
    const { fixture, component } = setup(UserRole.TUTOR, 'Familia / Tutor');
    const ids = component.secciones().map(s => s.id);
    expect(ids).toEqual(['evaluaciones-tutor', 'notificaciones', 'chat-tutor', 'recuperar-contrasena']);
    expect(fixture.nativeElement.textContent).toContain('Ir a Mis Trabajos');
  });

  it('enlaza únicamente a rutas registradas en el enrutador y navega por anclas con ir()', () => {
    const rutasRegistradas = new Set(
      (routes.find(r => r.path === '')?.children ?? []).map(c => '/' + c.path)
    );
    expect(rutasRegistradas.has('/ayuda')).toBe(true);

    for (const role of [UserRole.ADMIN, UserRole.ESPECIALISTA, UserRole.DOCENTE, UserRole.TUTOR]) {
      TestBed.resetTestingModule();
      const { fixture, component } = setup(role, 'Perfil');
      for (const s of component.secciones()) {
        if (s.enlace) {
          expect(rutasRegistradas.has(s.enlace.ruta)).toBe(true);
        }
      }
      const el = fixture.nativeElement.querySelector('#notificaciones') as HTMLElement;
      const scrollSpy = vi.fn();
      el.scrollIntoView = scrollSpy;
      component.ir('notificaciones');
      expect(scrollSpy).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
      expect(() => component.ir('inexistente')).not.toThrow();
    }
  });
});
