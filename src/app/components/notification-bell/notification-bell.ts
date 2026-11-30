import { Component, OnInit, OnDestroy, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { NotificationsService, NotificationItem } from '../../core/services/notifications.service';

@Component({
  selector: 'app-notification-bell',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './notification-bell.html',
  styleUrl: './notification-bell.css'
})
export class NotificationBell implements OnInit, OnDestroy {
  readonly service = inject(NotificationsService);
  private router = inject(Router);
  open = signal(false);
  actionError = signal('');
  busy = signal(false);

  ngOnInit(): void { void this.service.start(); }
  ngOnDestroy(): void { void this.service.stop(); }

  toggle(): void {
    this.open.update(value => !value);
    if (this.open()) void this.service.refresh(1);
  }

  async read(item: NotificationItem): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.actionError.set('');
    try { await this.service.markRead(item.id); }
    catch { this.actionError.set('No se pudo marcar como leída. Intenta de nuevo.'); }
    finally { this.busy.set(false); }
  }

  /** Enlaces internos admitidos: retroalimentación a familias y chat. */
  private esEnlaceInterno(url?: string): boolean {
    return !!url && (/^\/retroalimentacion\/\d+$/.test(url) || url === '/chat');
  }

  etiquetaEnlace(item: NotificationItem): string {
    return item.destination_url === '/chat' ? 'Ir al chat' : 'Ver retroalimentación';
  }

  async view(item: NotificationItem): Promise<void> {
    if (item.destination_url && this.esEnlaceInterno(item.destination_url)) {
      this.open.set(false);
      await this.router.navigateByUrl(item.destination_url);
    }
  }
}
