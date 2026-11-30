import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { authGuard } from './auth.guard';
import { AuthService } from '../../services/auth.service';

describe('Enlace de retroalimentación con sesión cerrada', () => {
  it('conserva el destino durante el acceso a login', () => {
    TestBed.configureTestingModule({ providers: [
      provideRouter([]), { provide: AuthService, useValue: { isLoggedIn: () => false } }
    ] });
    const result = TestBed.runInInjectionContext(() => authGuard(
      {} as ActivatedRouteSnapshot, { url: '/retroalimentacion/7' } as RouterStateSnapshot
    )) as UrlTree;
    expect(result.queryParams['returnUrl']).toBe('/retroalimentacion/7');
  });
});
