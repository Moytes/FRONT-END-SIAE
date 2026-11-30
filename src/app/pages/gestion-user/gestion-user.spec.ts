import { ComponentFixture, TestBed } from '@angular/core/testing';

import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { GestionUser } from './gestion-user';

describe('GestionUser', () => {
  let component: GestionUser;
  let fixture: ComponentFixture<GestionUser>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GestionUser],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    })
    .compileComponents();

    fixture = TestBed.createComponent(GestionUser);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
