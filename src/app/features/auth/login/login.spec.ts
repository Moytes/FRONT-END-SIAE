import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { Login } from './login';

describe('Login', () => {
  let component: Login;
  let fixture: ComponentFixture<Login>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [provideRouter([])]
    })
    .compileComponents();

    fixture = TestBed.createComponent(Login);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
  it('abre la retroalimentación después de iniciar sesión', async () => {
    const router = TestBed.inject(Router);
    vi.spyOn(TestBed.inject(ActivatedRoute).snapshot, 'queryParamMap', 'get').mockReturnValue(convertToParamMap({ returnUrl: '/retroalimentacion/7' }));
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    vi.spyOn(component.authService, 'login').mockResolvedValue(true);
    component.email = 'tutor@local.test';
    component.password = 'Prueba123!';
    await component.onSubmit();
    expect(navigate).toHaveBeenCalledWith('/retroalimentacion/7');
  });

  it('ignora un destino externo al iniciar sesión', async () => {
    const router = TestBed.inject(Router);
    vi.spyOn(TestBed.inject(ActivatedRoute).snapshot, 'queryParamMap', 'get').mockReturnValue(convertToParamMap({ returnUrl: 'https://example.com' }));
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    vi.spyOn(component.authService, 'login').mockResolvedValue(true);
    const route = component.authService.getDefaultRoute();
    component.email = 'tutor@local.test';
    component.password = 'Prueba123!';
    await component.onSubmit();
    expect(navigate).toHaveBeenCalledWith(route);
  });

  it('valida formato de correo, código de 6 dígitos y coincidencia de contraseña', () => {
    component.email = 'correo-incompleto';
    expect(component.isEmailValid).toBe(false);
    component.email = 'docente@local.test';
    expect(component.isEmailValid).toBe(true);

    component.resetCode = '123';
    expect(component.isCodeValid).toBe(false);
    component.resetCode = '123456';
    expect(component.isCodeValid).toBe(true);

    component.newPassword = 'NuevaClave123';
    component.confirmPassword = 'Distinta123';
    expect(component.passwordsMatch).toBe(false);
    expect(component.isNewPasswordValid).toBe(false);
    component.confirmPassword = 'NuevaClave123';
    expect(component.isNewPasswordValid).toBe(true);
  });

  it('completa el flujo de recuperación: solicitar, verificar y restablecer contraseña', async () => {
    const reqSpy = vi.spyOn(component.authService, 'requestPasswordReset').mockResolvedValue({ ok: true, expiresInMinutes: 10 });
    const verSpy = vi.spyOn(component.authService, 'verifyResetCode').mockResolvedValue({ ok: true });
    const resSpy = vi.spyOn(component.authService, 'resetPassword').mockResolvedValue({ ok: true });

    component.goTo('request');
    component.email = 'docente@local.test';
    await component.onRequestCode();
    expect(reqSpy).toHaveBeenCalledWith('docente@local.test');
    expect(component.view()).toBe('verify');
    expect(component.secondsLeft()).toBe(600);

    component.resetCode = '654321';
    await component.onVerifyCode();
    expect(verSpy).toHaveBeenCalledWith('docente@local.test', '654321');
    expect(component.view()).toBe('reset');

    component.newPassword = 'NuevaClave2026!';
    component.confirmPassword = 'NuevaClave2026!';
    await component.onResetPassword();
    expect(resSpy).toHaveBeenCalledWith('docente@local.test', '654321', 'NuevaClave2026!');
    expect(component.view()).toBe('done');
  });

  it('muestra error y no avanza cuando el código es rechazado', async () => {
    vi.spyOn(component.authService, 'verifyResetCode').mockResolvedValue({ ok: false, error: 'El código no es válido.' });
    component.view.set('verify');
    component.email = 'docente@local.test';
    component.resetCode = '123456';
    await component.onVerifyCode();
    expect(component.view()).toBe('verify');
    expect(component.errorMessage()).toBe('El código no es válido.');
  });

});
