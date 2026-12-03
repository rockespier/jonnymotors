import { ChangeDetectionStrategy, Component, PLATFORM_ID, effect, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { API_BASE_URL, CasoPublico, PublicApi, mediaUrl } from '@jm/data-access';
import { I18n } from '@jm/i18n';
import { BeforeAfter } from '@jm/ui';
import { useT } from '../shared/t';
import { foto } from '../site.config';

@Component({
  selector: 'jm-restoration',
  imports: [BeforeAfter],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section id="restauracion" class="jm-section" aria-labelledby="restauracion-title">
      <div class="jm-container grid gap-12 lg:grid-cols-12 lg:items-center">
        <div class="lg:col-span-4">
          <p class="jm-eyebrow">{{ t().restauracion.eyebrow }}</p>
          <h2 id="restauracion-title" class="mt-4 text-5xl leading-[0.92] font-bold md:text-7xl">{{ t().restauracion.title }}</h2>
          <p class="mt-6 text-lg text-muted">{{ caso()?.titulo ?? t().restauracion.text }}</p>
        </div>
        <div class="lg:col-span-8">
          @if (caso(); as c) {
            <jm-before-after [antes]="url(c.imagenAntes)" [despues]="url(c.imagenDespues)"
              [antesAlt]="t().restauracion.antes + ': ' + (c.marcaModelo ?? c.titulo)" [despuesAlt]="t().restauracion.despues + ': ' + (c.marcaModelo ?? c.titulo)"
              [etiquetaAntes]="t().restauracion.antes" [etiquetaDespues]="t().restauracion.despues" [ariaLabel]="t().restauracion.aria" />
          } @else {
            <!-- STAND-IN: reemplazar por un caso real del taller (se carga desde Admin → Casos). -->
            <jm-before-after [antes]="antes.src" [antesSrcset]="antes.srcset" [despues]="despues.src" [despuesSrcset]="despues.srcset"
              [antesAlt]="t().restauracion.altAntes" [despuesAlt]="t().restauracion.altDespues"
              [etiquetaAntes]="t().restauracion.antes" [etiquetaDespues]="t().restauracion.despues" [ariaLabel]="t().restauracion.aria" />
          }
        </div>
      </div>
    </section>
  `,
})
export class Restoration {
  protected readonly t = useT();
  protected readonly antes = foto('antes');
  protected readonly despues = foto('despues');
  protected readonly caso = signal<CasoPublico | null>(null);
  private readonly base = inject(API_BASE_URL);

  constructor() {
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
    const api = inject(PublicApi);
    const i18n = inject(I18n);
    effect(() => {
      api.casos(i18n.lang()).subscribe({ next: (c) => this.caso.set(c[0] ?? null), error: () => this.caso.set(null) });
    });
  }

  protected url(u: string): string {
    return mediaUrl(this.base, u) ?? u;
  }
}
