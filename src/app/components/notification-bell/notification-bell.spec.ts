import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { signal } from '@angular/core';
import { NotificationBell } from './notification-bell';
import { NotificationsService } from '../../core/services/notifications.service';

describe('Campana de notificaciones', () => {
  function setup() {
    const service = {
      page: signal({ items: [], total: 0, unread: 0, page: 1, pageSize: 20 }),
      loading: signal(false), error: signal(''),
      refresh: vi.fn(async () => {}), markRead: vi.fn(async () => {}),
      start: vi.fn(async () => {}), stop: vi.fn(async () => {})
    };
    TestBed.configureTestingModule({ providers: [
      provideRouter([]), { provide: NotificationsService, useValue: service }
    ] });
    const component = TestBed.createComponent(NotificationBell).componentInstance;
    return { component, service };
  }

  it('marca únicamente el aviso seleccionado y muestra el fallo si no se pudo guardar', async () => {
    const { component, service } = setup();
    service.markRead.mockRejectedValue(new Error('Sin conexión'));
    await component.read({ id: 7, title: 'Aviso', read: false, created_at: '' });
    expect(service.markRead).toHaveBeenCalledWith(7);
    expect(component.actionError()).toContain('No se pudo marcar');
    expect(component.busy()).toBe(false);
  });

  it('rechaza enlaces externos o rutas ajenas a la retroalimentación', async () => {
    const { component } = setup();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl');
    await component.view({ id: 1, title: 'Aviso', read: false, created_at: '', destination_url: 'https://example.com' });
    expect(navigate).not.toHaveBeenCalled();
  });

  it('abre el chat desde el aviso de un mensaje nuevo y muestra la etiqueta correcta', async () => {
    const { component } = setup();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const aviso = { id: 2, title: 'Nuevo mensaje en el chat', read: false, created_at: '', destination_url: '/chat' };
    expect(component.etiquetaEnlace(aviso)).toBe('Ir al chat');
    await component.view(aviso);
    expect(navigate).toHaveBeenCalledWith('/chat');
    expect(component.open()).toBe(false);
  });

  it('mantiene la etiqueta de retroalimentación y rechaza rutas internas no permitidas', async () => {
    const { component } = setup();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    expect(component.etiquetaEnlace({ id: 3, title: 'A', read: false, created_at: '', destination_url: '/retroalimentacion/5' }))
      .toBe('Ver retroalimentación');
    await component.view({ id: 4, title: 'A', read: false, created_at: '', destination_url: '/perfil' });
    expect(navigate).not.toHaveBeenCalled();
  });

  it('toggle abre el panel, consulta la primera página y muestra el conteo sin leer', () => {
    const page = signal({
      items: [{ id: 9, title: 'Nuevo mensaje en el chat', message: 'Tienes mensajes nuevos', read: false, created_at: '2026-11-26T11:34:00Z', destination_url: '/chat' }],
      total: 1, unread: 3, page: 1, pageSize: 20
    });
    const refresh = vi.fn(async () => {});
    TestBed.configureTestingModule({ providers: [
      provideRouter([]),
      { provide: NotificationsService, useValue: {
        page, loading: signal(false), error: signal(''),
        refresh, markRead: vi.fn(async () => {}), start: vi.fn(async () => {}), stop: vi.fn(async () => {})
      } }
    ] });
    const fixture = TestBed.createComponent(NotificationBell);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('3 sin leer');

    fixture.componentInstance.toggle();
    fixture.detectChanges();
    expect(fixture.componentInstance.open()).toBe(true);
    expect(refresh).toHaveBeenCalledWith(1);
    expect(fixture.nativeElement.querySelector('#notification-panel')?.textContent).toContain('Nuevo mensaje en el chat');
    expect(fixture.nativeElement.querySelector('#notification-panel')?.textContent).toContain('Sin leer');
  });

  it('muestra estado vacío y deshabilita paginación cuando no hay más páginas', () => {
    const { component } = setup();
    component.toggle();
    const fixture = TestBed.createComponent(NotificationBell);
    fixture.componentInstance.open.set(true);
    fixture.detectChanges();
    const panel = fixture.nativeElement.querySelector('#notification-panel') as HTMLElement;
    expect(panel.textContent).toContain('No tienes notificaciones.');
    const buttons = Array.from(panel.querySelectorAll('footer button')) as HTMLButtonElement[];
    expect(buttons[0].disabled).toBe(true);
    expect(buttons[1].disabled).toBe(true);
  });
});
