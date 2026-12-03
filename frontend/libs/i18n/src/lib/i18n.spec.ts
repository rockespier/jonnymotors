import { TestBed } from '@angular/core/testing';
import { I18n, esLang } from './i18n';

describe('I18n', () => {
  let i18n: I18n;
  beforeEach(() => (i18n = TestBed.inject(I18n)));

  it('arma rutas con el prefijo del idioma', () => {
    expect(i18n.path()).toBe('/es');
    expect(i18n.path('/marcas/bmw')).toBe('/es/marcas/bmw');
    expect(i18n.path('servicios/mecanica', 'en')).toBe('/en/servicios/mecanica');
  });

  it('cambia el idioma del documento', () => {
    i18n.set('en');
    expect(document.documentElement.lang).toBe('en');
    expect(i18n.locale()).toBe('en-US');
  });

  it('formatea fechas en hora de Lima', () => {
    expect(i18n.date('2026-12-04T03:00:00Z', { day: 'numeric', month: 'numeric' })).toBe('3/12');
  });

  it('valida idiomas', () => {
    expect(esLang('en')).toBe(true);
    expect(esLang('fr')).toBe(false);
  });
});
