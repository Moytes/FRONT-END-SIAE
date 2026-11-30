import { TestBed } from '@angular/core/testing';
import { of, Subject } from 'rxjs';
import { ChatPage } from './chat';
import { ChatService } from '../../core/services/chat.service';
import { AuthService } from '../../services/auth.service';
import { ChatChannel, ChatMessage } from '../../core/models/api-models';

describe('ChatPage', () => {
  const channel = { id: 1 } as ChatChannel;
  const message = { id: 10, channelId: 1, text: 'Seguimiento educativo' } as ChatMessage;
  let page: ChatPage;
  let history: Subject<ChatMessage[]>;
  let sendResult: Subject<ChatMessage>;
  let incoming: Subject<ChatMessage>;
  let markAsRead: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    history = new Subject();
    sendResult = new Subject();
    incoming = new Subject();
    markAsRead = vi.fn(() => of({}));
    TestBed.configureTestingModule({
      providers: [
        { provide: ChatService, useValue: {
          messages$: incoming.asObservable(),
          connect: async () => {},
          disconnect: async () => {},
          getMessages: () => history,
          sendMessage: () => sendResult,
          markAsRead,
          getChannels: () => of([])
        } },
        { provide: AuthService, useValue: { currentUser: () => ({ id: 'docente', role: 8 }) } }
      ]
    });
    page = TestBed.createComponent(ChatPage).componentInstance;
  });

  it('descarta un historial que llega después de cambiar de conversación', async () => {
    const pending = page.selectChannel(channel);
    page.activeChannelId.set(2);
    history.next([message]);
    await pending;
    expect(page.messages()).toEqual([]);
  });

  it('mantiene los mensajes anteriores de otro canal fuera del canal activo', async () => {
    page.activeChannelId.set(1);
    page.messages.set([message]);
    const pending = page.loadOlder();
    page.activeChannelId.set(2);
    page.messages.set([]);
    history.next([{ ...message, id: 9 }]);
    await pending;
    expect(page.messages()).toEqual([]);
  });

  it('informa un fallo de paginación y permite volver a intentarlo', async () => {
    page.activeChannelId.set(1);
    page.messages.set([message]);
    const pending = page.loadOlder();
    history.error(new Error('Sin conexión'));
    await pending;
    expect(page.error()).toContain('mensajes anteriores');
    expect(page.loadingMessages()).toBe(false);
    expect(page.messages()).toEqual([message]);
  });

  it('evita mostrar en otro canal el resultado de un envío pendiente', async () => {
    page.activeChannelId.set(1);
    page.draft = 'Seguimiento educativo';
    const pending = page.send();
    page.activeChannelId.set(2);
    sendResult.next(message);
    await pending;
    expect(page.messages()).toEqual([]);
    expect(page.sending()).toBe(false);
  });

  it('filtra canales por tipo y búsqueda textual', () => {
    page.channels.set([
      { id: 1, kind: 'DOCENTE_ESPECIALISTA', counterpartName: 'Especialista Ana', studentName: 'Lucía', counterpartRole: 'Aprendizaje', unreadCount: 0 } as ChatChannel,
      { id: 2, kind: 'FAMILIA_DOCENTE', counterpartName: 'Familia Pérez', studentName: 'Andrés', counterpartRole: 'Tutor', unreadCount: 1 } as ChatChannel
    ]);
    expect(page.showKindFilter()).toBe(true);
    expect(page.filteredChannels().length).toBe(2);

    page.kindFilter.set('FAMILIA_DOCENTE');
    expect(page.filteredChannels().map(c => c.id)).toEqual([2]);

    page.kindFilter.set('all');
    page.search.set('lucía');
    expect(page.filteredChannels().map(c => c.id)).toEqual([1]);
  });

  it('incrementa unreadCount para canales inactivos y deduplica mensajes en el canal activo', async () => {
    await page.ngOnInit();
    page.channels.set([
      { id: 1, kind: 'DOCENTE_ESPECIALISTA', counterpartName: 'Esp', studentName: 'Lucía', counterpartRole: 'Aprendizaje', unreadCount: 0 } as ChatChannel,
      { id: 2, kind: 'FAMILIA_DOCENTE', counterpartName: 'Fam', studentName: 'Andrés', counterpartRole: 'Tutor', unreadCount: 0 } as ChatChannel
    ]);
    page.activeChannelId.set(1);

    incoming.next({ id: 100, channelId: 2, senderId: 'fam', text: 'Hola maestro', createdAt: '2026-11-26T10:00:00Z' } as ChatMessage);
    expect(page.channels().find(c => c.id === 2)?.unreadCount).toBe(1);

    const activeMsg = { id: 101, channelId: 1, senderId: 'esp', text: 'Sugerencia', createdAt: '2026-11-26T10:01:00Z' } as ChatMessage;
    incoming.next(activeMsg);
    incoming.next(activeMsg);
    expect(page.messages().length).toBe(1);
    expect(markAsRead).toHaveBeenCalledWith(1);
  });
});
