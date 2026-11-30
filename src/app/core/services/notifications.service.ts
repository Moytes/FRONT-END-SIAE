import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { HubConnection, HubConnectionBuilder } from '@microsoft/signalr';
import { ApiService } from './api';
import { environment } from '../../../environments/environment';

export interface NotificationItem {
  id: number;
  title: string;
  message?: string;
  read: boolean;
  read_at?: string;
  created_at: string;
  destination_url?: string;
}
export interface NotificationPage {
  items: NotificationItem[];
  total: number;
  unread: number;
  page: number;
  pageSize: number;
}

@Injectable({ providedIn: 'root' })
export class NotificationsService {
  private api = inject(ApiService);
  private connection?: HubConnection;
  private polling?: ReturnType<typeof setInterval>;
  private generation = 0;
  private refreshId = 0;

  page = signal<NotificationPage>({ items: [], total: 0, unread: 0, page: 1, pageSize: 20 });
  error = signal('');
  loading = signal(false);

  async start(): Promise<void> {
    const generation = ++this.generation;
    this.connection = new HubConnectionBuilder()
      .withUrl(environment.apiUrl + '/notificaciones/hub', {
        accessTokenFactory: () => localStorage.getItem('SIAE_JWT_TOKEN') ?? ''
      })
      .withAutomaticReconnect()
      .build();
    this.connection.on('notificacionesActualizadas', () => this.refresh());
    this.connection.onreconnected(() => this.refresh());
    // Recupera avisos cuando hubo desconexión y mantiene el estado al volver a la aplicación.
    this.polling = setInterval(() => this.refresh(), 60000);
    await this.refresh(1);
    if (generation !== this.generation) return;
    try { await this.connection.start(); }
    catch { /* La consulta periódica sigue recuperando los avisos persistidos. */ }
  }

  async stop(): Promise<void> {
    ++this.generation;
    ++this.refreshId;
    if (this.polling) clearInterval(this.polling);
    this.polling = undefined;
    const connection = this.connection;
    this.connection = undefined;
    await connection?.stop();
    this.page.set({ items: [], total: 0, unread: 0, page: 1, pageSize: 20 });
    this.loading.set(false);
    this.error.set('');
  }

  async refresh(page = this.page().page): Promise<void> {
    const request = ++this.refreshId;
    this.loading.set(true);
    try {
      const data = await firstValueFrom(this.api.get<NotificationPage>('api/notificaciones?page=' + page));
      if (request !== this.refreshId) return;
      this.page.set(data);
      this.error.set('');
    } catch {
      if (request === this.refreshId) this.error.set('No se pudieron cargar las notificaciones.');
    } finally {
      if (request === this.refreshId) this.loading.set(false);
    }
  }

  async markRead(id: number): Promise<void> {
    await firstValueFrom(this.api.post('api/notificaciones/' + id + '/leida', {}));
    await this.refresh();
  }
}
