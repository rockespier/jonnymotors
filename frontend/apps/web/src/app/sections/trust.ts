import { ChangeDetectionStrategy, Component, PLATFORM_ID, effect, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { API_BASE_URL, PublicApi, TestimonioPublico, mediaUrl } from '@jm/data-access';
import { I18n } from '@jm/i18n';
import { useT } from '../shared/t';

@Component({
  selector: 'jm-trust',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section id="garantias" class="jm-section bg-surface" aria-labelledby="garantias-title">
      <div class="jm-container">
        <p class="jm-eyebrow">{{ t().confianza.eyebrow }}</p>
        <h2 id="garantias-title" class="mt-4 max-w-3xl text-5xl leading-[0.92] font-bold md:text-7xl">{{ t().confianza.title }}</h2>
        <ul class="mt-14 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2">
          @for (g of t().confianza.items; track g.t) {
            <li class="bg-bg p-8 md:p-10" [attr.data-assumed]="g.supuesto ? '' : null">
              <h3 class="text-3xl font-bold">{{ g.t }}</h3>
              <p class="mt-3 text-muted">{{ g.d }}</p>
            </li>
          }
        </ul>

        <!-- Solo testimonios reales, cargados y aprobados por el taller en Admin → Testimonios -->
        @if (testimonios().length) {
          <h3 class="mt-20 text-3xl font-bold">{{ t().confianza.testimonios }}</h3>
          <div class="mt-8 grid gap-4 md:grid-cols-3">
            @for (x of testimonios().slice(0, 3); track x.autor) {
              <figure class="flex flex-col rounded-2xl border border-line bg-bg p-8">
                <div class="text-brand-yellow" [attr.aria-label]="x.calificacion + '/5'">{{ estrellas(x.calificacion) }}</div>
                <blockquote class="mt-4 grow text-lg">“{{ x.texto }}”</blockquote>
                <figcaption class="mt-6 flex items-center gap-3">
                  @if (x.fotoUrl) { <img [src]="url(x.fotoUrl)" alt="" width="40" height="40" class="size-10 rounded-full object-cover" loading="lazy" /> }
                  <span><span class="block font-bold">{{ x.autor }}</span>@if (x.vehiculo) {<span class="text-sm text-muted">{{ x.vehiculo }}</span>}</span>
                </figcaption>
              </figure>
            }
          </div>
        }
      </div>
    </section>
  `,
})
export class Trust {
  protected readonly t = useT();
  protected readonly testimonios = signal<TestimonioPublico[]>([]);
  private readonly base = inject(API_BASE_URL);

  constructor() {
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
    const api = inject(PublicApi);
    const i18n = inject(I18n);
    effect(() => api.testimonios(i18n.lang()).subscribe({ next: (t) => this.testimonios.set(t), error: () => this.testimonios.set([]) }));
  }

  protected estrellas(n: number): string {
    return '★'.repeat(n) + '☆'.repeat(5 - n);
  }

  protected url(u: string): string {
    return mediaUrl(this.base, u) ?? u;
  }
}
