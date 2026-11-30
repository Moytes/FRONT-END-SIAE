import { Component, OnDestroy, OnInit, HostListener, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subscription, firstValueFrom } from 'rxjs';
import { FamilyFeedback, FamilyFeedbackService } from '../../core/services/family-feedback.service';
import { NotificationsService } from '../../core/services/notifications.service';
import { CanDeactivateFn } from '@angular/router';
import { UserRole } from '../../core/models/api-models';
import { AuthService } from '../../services/auth.service';

@Component({
  selector:'app-family-feedback',
  standalone:true,
  imports:[CommonModule, FormsModule, RouterLink],
  templateUrl:'./family-feedback.html',
  styleUrl:'./family-feedback.css'
})
export class FamilyFeedbackPage implements OnInit, OnDestroy {
  private service = inject(FamilyFeedbackService);
  private notifications = inject(NotificationsService);
  private auth = inject(AuthService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private subscription?: Subscription;
  private saved = '';
  private requestId: string = crypto.randomUUID();
  private generation = 0;

  studentId = '';
  studentName = signal('');
  items = signal<FamilyFeedback[]>([]);
  detail = signal<FamilyFeedback | null>(null);
  title = '';
  body = '';
  loading = signal(true);
  busy = signal(false);
  error = signal('');
  message = signal('');

  get isSpecialist(): boolean { return Number(this.auth.currentUser()?.role) === UserRole.ESPECIALISTA; }
  get editable(): boolean { return this.isSpecialist && !this.loading() && (!this.detail() || this.detail()?.status === 'BORRADOR'); }

  ngOnInit(): void {
    this.subscription = this.route.paramMap.subscribe(params => {
      this.studentId = params.get('id') ?? '';
      void this.load(Number(params.get('feedbackId')) || undefined);
    });
  }
  ngOnDestroy(): void { ++this.generation; this.subscription?.unsubscribe(); }

  private async load(id?: number): Promise<void> {
    const generation = ++this.generation;
    this.loading.set(true);
    this.error.set('');
    this.detail.set(null);
    this.studentName.set('');
    this.items.set([]);
    this.title = '';
    this.body = '';
    this.saved = '';
    this.message.set('');
    try {
      if (id) {
        const data = await firstValueFrom(this.service.detail(id));
        if (generation !== this.generation) return;
        this.detail.set(data);
        this.studentId = data.studentId;
        this.studentName.set(data.studentName);
        this.title = data.title;
        this.body = data.body;
        this.saved = this.snapshot();
        if (data.notificationId) {
          try { await this.notifications.markRead(data.notificationId); }
          catch { this.message.set('El contenido se cargó. La lectura del aviso no se pudo registrar. Puedes marcarlo desde la campana.'); }
        }
      } else {
        this.requestId = crypto.randomUUID();
        const data = await firstValueFrom(this.service.history(this.studentId));
        if (generation !== this.generation) return;
        this.studentName.set(data.studentName);
        this.items.set(data.items);
        this.saved = this.snapshot();
      }
    } catch (error) { this.error.set(this.errorText(error)); }
    finally { if (generation === this.generation) this.loading.set(false); }
  }

  newDraft(): void {
    if (this.tieneCambiosSinGuardar() && !confirm('Hay cambios sin guardar. ¿Deseas descartarlos?')) return;
    this.detail.set(null);
    this.title = '';
    this.body = '';
    this.requestId = crypto.randomUUID();
    this.saved = this.snapshot();
    this.message.set('');
    this.error.set('');
    void this.router.navigate(['/especialista/alumnos', this.studentId, 'retroalimentacion']);
  }

  async save(): Promise<void> {
    if (this.busy() || !this.editable) return;
    this.error.set('');
    if (!this.title.trim() || !this.body.trim()) {
      this.error.set('Escribe el título y el contenido de la retroalimentación.');
      return;
    }
    this.busy.set(true);
    try {
      await this.persist();
      this.message.set('Borrador guardado.');
    } catch (error) { this.error.set(this.errorText(error)); }
    finally { this.busy.set(false); }
  }

  async publish(): Promise<void> {
    if (this.busy() || !this.editable) return;
    if (!this.title.trim() || !this.body.trim()) {
      this.error.set('Escribe el título y el contenido de la retroalimentación.');
      return;
    }
    if (!confirm('¿Publicar y avisar a los tutores con cuenta activa? La retroalimentación publicada quedará disponible para ellos.')) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await this.persist();
      const data = this.detail()!;
      await firstValueFrom(this.service.publish(data.id, data.version));
      this.detail.set(await firstValueFrom(this.service.detail(data.id)));
      this.saved = this.snapshot();
      this.message.set('Retroalimentación publicada. Los avisos quedaron guardados para la familia.');
    } catch (error) { this.error.set(this.errorText(error)); }
    finally { this.busy.set(false); }
  }

  private async persist(): Promise<void> {
    const draft = { title: this.title, body: this.body, version: this.detail()?.version ?? 0, requestId: this.requestId };
    const data = await firstValueFrom(this.detail()
      ? this.service.update(this.detail()!.id, draft)
      : this.service.create(this.studentId, draft));
    this.detail.set({ ...data, studentName: this.studentName() });
    this.title = data.title;
    this.body = data.body;
    this.saved = this.snapshot();
    const history = await firstValueFrom(this.service.history(this.studentId));
    this.items.set(history.items);
  }

  open(id: number): void { void this.router.navigate(['/retroalimentacion', id]); }

  tieneCambiosSinGuardar(): boolean {
    return this.editable && this.snapshot() !== this.saved;
  }
  @HostListener('window:beforeunload', ['$event'])
  beforeUnload(event: BeforeUnloadEvent): void {
    if (this.tieneCambiosSinGuardar()) event.preventDefault();
  }
  private snapshot(): string { return JSON.stringify([this.title, this.body]); }
  private errorText(error: any): string {
    if (error?.status === 403 || error?.status === 404) return 'No tienes acceso a esta retroalimentación o al alumno solicitado.';
    return typeof error?.error?.data === 'string' ? error.error.data : 'No se pudo completar la operación. Intenta de nuevo.';
  }
}

export const feedbackUnsavedGuard: CanDeactivateFn<FamilyFeedbackPage> = component =>
  !component.tieneCambiosSinGuardar() || confirm('Hay cambios sin guardar en la retroalimentación. ¿Deseas descartarlos?');
