import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { ChatService } from './chat.service';
import { ApiService } from './api';

describe('ChatService', () => {
  function setup() {
    const get = vi.fn(() => of([]));
    const post = vi.fn(() => of({ data: { id: 1 } }));
    TestBed.configureTestingModule({
      providers: [{ provide: ApiService, useValue: { get, post } }]
    });
    return { service: TestBed.inject(ChatService), get, post };
  }

  it('consulta canales, contactos y mensajes con paginación beforeId', () => {
    const { service, get } = setup();
    service.getChannels().subscribe();
    expect(get).toHaveBeenCalledWith('api/chat/canales');

    service.getContacts().subscribe();
    expect(get).toHaveBeenCalledWith('api/chat/contactos');

    service.getMessages(5).subscribe();
    expect(get).toHaveBeenCalledWith('api/chat/canales/5/mensajes');

    service.getMessages(5, 99).subscribe();
    expect(get).toHaveBeenCalledWith('api/chat/canales/5/mensajes?beforeId=99');
  });

  it('abre canal, envía mensaje y marca lectura enviando objeto JSON vacío', () => {
    const { service, post } = setup();
    service.openChannel('est-1', 'usr-2').subscribe();
    expect(post).toHaveBeenCalledWith('api/chat/canales', { studentId: 'est-1', userId: 'usr-2' });

    service.sendMessage(5, 'Hola').subscribe();
    expect(post).toHaveBeenCalledWith('api/chat/canales/5/mensajes', { text: 'Hola' });

    service.markAsRead(5).subscribe();
    expect(post).toHaveBeenCalledWith('api/chat/canales/5/leido', {});
  });
});
