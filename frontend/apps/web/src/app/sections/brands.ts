import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { I18n } from '@jm/i18n';
import { useT } from '../shared/t';
import { MARCAS, OTRAS_MARCAS } from '../site.config';

@Component({
  selector: 'jm-brands',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section id="marcas" class="jm-section" aria-labelledby="marcas-title">
      <div class="jm-container">
        <div class="grid gap-8 lg:grid-cols-12 lg:items-end">
          <div class="lg:col-span-7">
            <p class="jm-eyebrow">{{ t().marcas.eyebrow }}</p>
            <h2 id="marcas-title" class="mt-4 text-5xl leading-[0.92] font-bold md:text-7xl">{{ t().marcas.title }}</h2>
          </div>
          <p class="text-lg text-muted lg:col-span-5">{{ t().marcas.text }}</p>
        </div>
        <ul class="mt-14 border-t border-line">
          @for (m of marcas; track m.slug) {
            <li class="border-b border-line">
              <a [routerLink]="i18n.path('marcas/' + m.slug)" [attr.aria-label]="t().marcas.ver(m.nombre)"
                 class="group flex min-h-20 items-center justify-between gap-6 py-3 font-display text-[clamp(2.5rem,6vw,5.5rem)] leading-none font-bold uppercase transition hover:text-accent">
                <span>{{ m.nombre }}</span>
                <svg viewBox="0 0 24 24" class="size-8 shrink-0 transition group-hover:translate-x-2 md:size-12" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
              </a>
            </li>
          }
        </ul>
        <p class="mt-8 font-display text-xl font-bold tracking-[0.08em] text-muted uppercase">{{ otras }}</p>
      </div>
    </section>
  `,
})
export class Brands {
  protected readonly i18n = inject(I18n);
  protected readonly t = useT();
  protected readonly marcas = MARCAS;
  protected readonly otras = OTRAS_MARCAS.join(' · ');
}
