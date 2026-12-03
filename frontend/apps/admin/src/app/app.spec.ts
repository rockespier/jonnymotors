import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { API_BASE_URL } from '@jm/data-access';
import { Login } from './pages/login';

describe('Login', () => {
  it('muestra error si se envía vacío', async () => {
    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [provideRouter([]), provideHttpClient(), { provide: API_BASE_URL, useValue: '' }],
    }).compileComponents();
    const f = TestBed.createComponent(Login);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    el.querySelector('form')!.dispatchEvent(new Event('submit'));
    f.detectChanges();
    expect(el.querySelector('[role=alert]')?.textContent).toContain('correo');
  });
});
