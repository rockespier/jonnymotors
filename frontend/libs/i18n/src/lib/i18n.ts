import { DOCUMENT } from '@angular/common';
import { Injectable, computed, inject, signal } from '@angular/core';

export type Lang = 'es' | 'en';
export const LANGS: readonly Lang[] = ['es', 'en'];
export const DEFAULT_LANG: Lang = 'es';

export function esLang(v: unknown): v is Lang {
  return v === 'es' || v === 'en';
}

/** Idioma activo + formateadores. Los textos viven en diccionarios tipados de cada app. */
@Injectable({ providedIn: 'root' })
export class I18n {
  private readonly doc = inject(DOCUMENT);
  readonly lang = signal<Lang>(DEFAULT_LANG);
  readonly locale = computed(() => (this.lang() === 'en' ? 'en-US' : 'es-PE'));

  set(lang: Lang): void {
    this.lang.set(lang);
    this.doc.documentElement.lang = lang;
  }

  money(value: number, currency = 'PEN'): string {
    return new Intl.NumberFormat(this.locale(), { style: 'currency', currency, maximumFractionDigits: 0 }).format(value);
  }

  date(value: string | Date, opts: Intl.DateTimeFormatOptions): string {
    return new Intl.DateTimeFormat(this.locale(), { timeZone: 'America/Lima', ...opts }).format(new Date(value));
  }

  /** Ruta con prefijo de idioma: path('marcas/bmw') → /es/marcas/bmw */
  path(rest = '', lang: Lang = this.lang()): string {
    return `/${lang}${rest ? '/' + rest.replace(/^\//, '') : ''}`;
  }
}

/** Crea un selector de diccionario reactivo: const t = dictionary({ es, en }); t().hero.title */
export function dictionary<T>(dicts: Record<Lang, T>) {
  const i18n = inject(I18n);
  return computed(() => dicts[i18n.lang()]);
}
