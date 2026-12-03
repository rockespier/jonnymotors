import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { API_BASE_URL } from '@jm/data-access';
import { I18n } from '@jm/i18n';
import { en } from './i18n/en';
import { es } from './i18n/es';
import { Shell } from './shell';

describe('Shell', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      imports: [Shell],
      providers: [provideRouter([]), provideHttpClient(), { provide: API_BASE_URL, useValue: '' }],
    }).compileComponents(),
  );

  it('renderiza logo, selector de tema y navegación', () => {
    const f = TestBed.createComponent(Shell);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('jm-logo img')).toBeTruthy();
    expect(el.querySelector('jm-theme-toggle button')).toBeTruthy();
    expect(el.textContent).toContain(es.nav.servicios);
  });

  it('cambia los textos al idioma inglés', () => {
    const f = TestBed.createComponent(Shell);
    TestBed.inject(I18n).set('en');
    f.detectChanges();
    expect((f.nativeElement as HTMLElement).textContent).toContain(en.nav.servicios);
  });
});

describe('Diccionarios', () => {
  it('EN y ES tienen las mismas claves', () => {
    const claves = (o: object, p = ''): string[] =>
      Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v) ? claves(v, p + k + '.') : [p + k]));
    expect(claves(en).sort()).toEqual(claves(es).sort());
  });
});
