import { TestBed } from '@angular/core/testing';
import { ThemeService } from './theme.service';

describe('ThemeService', () => {
  beforeEach(() => localStorage.clear());

  it('alterna el tema, aplica la clase dark y lo persiste', () => {
    localStorage.setItem('jm-theme', 'dark');
    const svc = TestBed.inject(ThemeService);
    TestBed.tick();
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    svc.toggle();
    TestBed.tick();
    expect(svc.theme()).toBe('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(localStorage.getItem('jm-theme')).toBe('light');
  });
});
