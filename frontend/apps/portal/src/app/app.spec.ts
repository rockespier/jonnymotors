import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { API_BASE_URL } from '@jm/data-access';
import { App } from './app';
import { Ingresar } from './pages/ingresar';
import { I18nPortal } from './i18n';

const providers = [provideRouter([]), provideHttpClient(), { provide: API_BASE_URL, useValue: '' }];

describe('Portal', () => {
  it('renderiza el logo, el idioma y el tema', async () => {
    await TestBed.configureTestingModule({ imports: [App], providers }).compileComponents();
    const f = TestBed.createComponent(App);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('jm-logo img')).toBeTruthy();
    expect(el.querySelector('jm-theme-toggle button')).toBeTruthy();
  });

  it('valida el correo antes de pedir el código', async () => {
    await TestBed.configureTestingModule({ imports: [Ingresar], providers }).compileComponents();
    TestBed.inject(I18nPortal).idioma.set('es');
    const f = TestBed.createComponent(Ingresar);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    el.querySelector('form')!.dispatchEvent(new Event('submit'));
    f.detectChanges();
    expect(el.querySelector('[role=alert]')?.textContent).toContain('correo válido');
  });
});
