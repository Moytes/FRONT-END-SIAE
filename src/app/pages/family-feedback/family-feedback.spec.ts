import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { FamilyFeedbackPage } from './family-feedback';
import { FamilyFeedbackService, FamilyFeedback } from '../../core/services/family-feedback.service';
import { NotificationsService } from '../../core/services/notifications.service';
import { AuthService } from '../../services/auth.service';

describe('Retroalimentación para la familia', () => {
  const draft = {
    id: 1, studentId: 'alumno', authorId: 'autor', title: 'Observación',
    body: 'Participación en la actividad', status: 'BORRADOR', version: 1,
    studentName: 'Alumno de prueba', authorName: 'Especialista', createdAt: '2026-11-19'
  } as FamilyFeedback;
  let service: { create: ReturnType<typeof vi.fn>; update: ReturnType<typeof vi.fn>; publish: ReturnType<typeof vi.fn>; history: ReturnType<typeof vi.fn>; detail: ReturnType<typeof vi.fn> };
  let markRead: ReturnType<typeof vi.fn>;

  function setup(role = 5) {
    service = {
      create: vi.fn(() => of(draft)),
      update: vi.fn(() => of({ ...draft, version: 2 })),
      publish: vi.fn(() => of({})),
      history: vi.fn(() => of({ studentId: 'alumno', studentName: 'Alumno de prueba', items: [draft] })),
      detail: vi.fn(() => of({ ...draft, status: 'PUBLICADA' }))
    };
    markRead = vi.fn(async () => {});
    TestBed.configureTestingModule({ providers: [
      provideRouter([]),
      { provide: ActivatedRoute, useValue: {} },
      { provide: FamilyFeedbackService, useValue: service },
      { provide: NotificationsService, useValue: { markRead } },
      { provide: AuthService, useValue: { currentUser: () => ({ role }) } }
    ] });
    const page = TestBed.createComponent(FamilyFeedbackPage).componentInstance;
    page.studentId = 'alumno';
    page.studentName.set('Alumno de prueba');
    page.loading.set(false);
    page.title = draft.title;
    page.body = draft.body;
    return page;
  }

  it('guardar borrador conserva el contenido sin publicar ni enviar avisos', async () => {
    const page = setup();
    await page.save();
    expect(service.create).toHaveBeenCalledOnce();
    expect(service.publish).not.toHaveBeenCalled();
    expect(page.detail()?.status).toBe('BORRADOR');
    expect(page.message()).toContain('Borrador guardado');
  });

  it('cancelar la confirmación conserva el borrador', async () => {
    const page = setup();
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    await page.publish();
    expect(service.create).not.toHaveBeenCalled();
    expect(service.publish).not.toHaveBeenCalled();
    confirm.mockRestore();
  });

  it('publica la versión devuelta por el guardado y pasa a consulta', async () => {
    const page = setup();
    page.detail.set(draft);
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    await page.publish();
    expect(service.publish).toHaveBeenCalledWith(1, 2);
    expect(page.editable).toBe(false);
    expect(page.busy()).toBe(false);
    confirm.mockRestore();
  });

  it('conserva el texto y el aviso de cambios al fallar el guardado', async () => {
    const page = setup();
    service.create.mockReturnValue(throwError(() => ({ status: 409, error: { data: 'El registro cambió.' } })));
    await page.save();
    expect(page.error()).toContain('El registro cambió');
    expect(page.body).toBe(draft.body);
    expect(page.tieneCambiosSinGuardar()).toBe(true);
    expect(page.busy()).toBe(false);
  });

  it('el tutor consulta sin acceder a acciones de escritura', async () => {
    const page = setup(9);
    expect(page.editable).toBe(false);
    await page.save();
    await page.publish();
    expect(service.create).not.toHaveBeenCalled();
    expect(service.publish).not.toHaveBeenCalled();
  });
});
