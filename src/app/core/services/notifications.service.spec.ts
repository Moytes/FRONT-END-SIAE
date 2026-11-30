import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { NotificationsService, NotificationPage } from './notifications.service';
import { ApiService } from './api';

describe('NotificationsService', () => {
  function setup(getMock?: ReturnType<typeof vi.fn>, postMock?: ReturnType<typeof vi.fn>) {
    const get = getMock ?? vi.fn(() => of({ items: [], total: 0, unread: 0, page: 1, pageSize: 20 }));
    const post = postMock ?? vi.fn(() => of({ id: 1, read: true }));
    TestBed.configureTestingModule({
      providers: [{ provide: ApiService, useValue: { get, post } }]
    });
    return { service: TestBed.inject(NotificationsService), get, post };
  }

  it('refresh carga la página solicitada y limpia el estado de error', async () => {
    const page: NotificationPage = {
      items: [{ id: 10, title: 'Nueva retroalimentación', read: false, created_at: '2026-11-26' }],
      total: 1, unread: 1, page: 1, pageSize: 20
    };
    const { service, get } = setup(vi.fn(() => of(page)));
    service.error.set('Error previo');

    await service.refresh(1);

    expect(get).toHaveBeenCalledWith('api/notificaciones?page=1');
    expect(service.page()).toEqual(page);
    expect(service.error()).toBe('');
    expect(service.loading()).toBe(false);
  });

  it('refresh muestra error cuando falla la consulta HTTP', async () => {
    const { service } = setup(vi.fn(() => throwError(() => new Error('Network error'))));
    await service.refresh(1);
    expect(service.error()).toContain('No se pudieron cargar');
    expect(service.loading()).toBe(false);
  });

  it('refresh ignora respuestas obsoletas si llega una consulta más reciente', async () => {
    const primera = new Subject<NotificationPage>();
    const segunda = new Subject<NotificationPage>();
    const get = vi.fn()
      .mockReturnValueOnce(primera.asObservable())
      .mockReturnValueOnce(segunda.asObservable());
    const { service } = setup(get);

    const p1 = service.refresh(1);
    const p2 = service.refresh(2);

    segunda.next({ items: [{ id: 2, title: 'Reciente', read: false, created_at: '' }], total: 1, unread: 1, page: 2, pageSize: 20 });
    segunda.complete();
    await p2;

    primera.next({ items: [{ id: 1, title: 'Vieja', read: false, created_at: '' }], total: 1, unread: 1, page: 1, pageSize: 20 });
    primera.complete();
    await p1;

    expect(service.page().page).toBe(2);
    expect(service.page().items[0].title).toBe('Reciente');
  });

  it('markRead envía POST al endpoint de lectura y recarga el historial', async () => {
    const { service, get, post } = setup();
    await service.markRead(42);
    expect(post).toHaveBeenCalledWith('api/notificaciones/42/leida', {});
    expect(get).toHaveBeenCalledWith('api/notificaciones?page=1');
  });

  it('stop reinicia la página, el error y el indicador de carga', async () => {
    const { service } = setup();
    service.page.set({ items: [{ id: 1, title: 'A', read: false, created_at: '' }], total: 1, unread: 1, page: 1, pageSize: 20 });
    service.error.set('Fallo');
    await service.stop();
    expect(service.page().items).toEqual([]);
    expect(service.page().unread).toBe(0);
    expect(service.error()).toBe('');
    expect(service.loading()).toBe(false);
  });
});
