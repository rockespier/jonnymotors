import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { I18n } from '@jm/i18n';
import { map } from 'rxjs';
import { BookingIntent } from '../shared/booking-intent';
import { Photo } from '../shared/photo';
import { Seo } from '../shared/seo';
import { useT } from '../shared/t';
import { MARCAS, SERVICIOS, SITE, foto, whatsappUrl } from '../site.config';

@Component({
  selector: 'jm-service-page',
  imports: [RouterLink, Photo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (servicio(); as s) {
      <section class="relative isolate flex min-h-[calc(100svh-4.5rem)] items-end overflow-hidden bg-black text-white" data-enter aria-labelledby="servicio-title">
        <div class="absolute inset-0 -z-10" data-enter-media>
          <jm-photo [key]="s.key" [alt]="item().alt" sizes="100vw" [eager]="true" class="h-full" />
        </div>
        <div class="absolute inset-0 -z-10 bg-[linear-gradient(to_top,rgba(0,0,0,0.9)_0%,rgba(0,0,0,0.55)_50%,rgba(0,0,0,0.15)_100%)]"></div>
        <div class="jm-container pb-16 md:pb-24">
          <p class="jm-eyebrow !text-white/75" data-enter-item>{{ t().servicioPagina.eyebrow }}</p>
          <h1 id="servicio-title" class="mt-5 max-w-5xl text-[clamp(3rem,8vw,7rem)] leading-[0.88] font-bold" data-enter-item>{{ pagina().h1 }}</h1>
          <p class="mt-7 max-w-2xl text-lg text-white/80 md:text-xl" data-enter-item>{{ pagina().intro }}</p>
          <div class="mt-10 flex flex-col gap-3 sm:flex-row" data-enter-item>
            <button type="button" class="jm-btn bg-brand-yellow text-black hover:brightness-110" (click)="reservar(s.cat)">{{ t().servicios.reservar }}</button>
            <a [href]="whatsapp()" target="_blank" rel="noopener" class="jm-btn border border-white/40 text-white hover:bg-white hover:text-black">{{ t().hero.whatsapp }}</a>
          </div>
        </div>
      </section>

      <section class="jm-section" aria-labelledby="incluye-title">
        <div class="jm-container grid gap-12 lg:grid-cols-12">
          <div class="lg:col-span-4">
            <h2 id="incluye-title" class="text-5xl leading-[0.92] font-bold md:text-7xl">{{ t().servicioPagina.incluye }}</h2>
          </div>
          <ol class="grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2 lg:col-span-8">
            @for (x of pagina().incluye; track x; let i = $index) {
              <li class="flex min-h-28 items-start gap-5 bg-surface p-7">
                <span class="font-display text-3xl font-bold text-accent tabular-nums">0{{ i + 1 }}</span>
                <span class="pt-1 text-lg font-medium">{{ x }}</span>
              </li>
            }
          </ol>
        </div>
      </section>

      <section class="jm-section bg-surface" aria-labelledby="faq-title">
        <div class="jm-container grid gap-12 lg:grid-cols-12">
          <div class="lg:col-span-5">
            <h2 id="faq-title" class="text-5xl leading-[0.92] font-bold md:text-7xl">{{ t().servicioPagina.faq }}</h2>
          </div>
          <div class="divide-y divide-line border-y border-line lg:col-span-7">
            @for (f of pagina().faq; track f.q) {
              <details class="group py-2" name="faq">
                <summary class="flex min-h-16 cursor-pointer list-none items-center justify-between gap-6 text-xl font-bold">
                  {{ f.q }}
                  <svg viewBox="0 0 24 24" class="size-5 shrink-0 transition group-open:rotate-45" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
                </summary>
                <p class="pb-6 text-muted">{{ f.a }}</p>
              </details>
            }
          </div>

          <nav class="lg:col-span-12" [attr.aria-label]="t().servicioPagina.otros">
            <h2 class="jm-eyebrow">{{ t().servicioPagina.otros }}</h2>
            <ul class="mt-4 flex flex-wrap gap-x-8 gap-y-2">
              @for (o of otros(); track o.slug) {
                <li><a [routerLink]="i18n.path('servicios/' + o.slug)" class="jm-link inline-flex min-h-11 items-center font-display text-3xl font-bold uppercase">{{ titulo(o.key) }}</a></li>
              }
            </ul>
            <h2 class="mt-10 jm-eyebrow">{{ t().servicioPagina.marcas }}</h2>
            <ul class="mt-4 flex flex-wrap gap-x-6 gap-y-2">
              @for (m of marcas; track m.slug) {
                <li><a [routerLink]="i18n.path('marcas/' + m.slug)" class="jm-link inline-flex min-h-11 items-center font-display text-xl font-bold uppercase text-muted hover:text-fg">{{ m.nombre }}</a></li>
              }
            </ul>
          </nav>
        </div>
      </section>
    }
  `,
})
export class ServicePage {
  protected readonly i18n = inject(I18n);
  protected readonly t = useT();
  private readonly router = inject(Router);
  private readonly intent = inject(BookingIntent);
  private readonly slug = toSignal(inject(ActivatedRoute).paramMap.pipe(map((p) => p.get('slug'))));
  protected readonly marcas = MARCAS;
  protected readonly servicio = computed(() => SERVICIOS.find((s) => s.slug === this.slug()) ?? null);
  protected readonly otros = computed(() => SERVICIOS.filter((s) => s.slug !== this.slug()));
  protected readonly pagina = computed(() => this.t().servicioPagina.items[this.servicio()!.key]);
  protected readonly item = computed(() => this.t().servicios.items.find((i) => i.key === this.servicio()!.key)!);
  protected readonly whatsapp = computed(() => whatsappUrl(this.t().servicioPagina.whatsapp(this.item().titulo)));

  constructor() {
    const seo = inject(Seo);
    effect(() => {
      const s = this.servicio();
      if (!s) {
        this.router.navigate([this.i18n.path()]);
        return;
      }
      const p = this.pagina();
      const lang = this.i18n.lang();
      const url = `${SITE.url}/${lang}/servicios/${s.slug}`;
      seo.set({
        title: p.metaTitle, description: p.metaDesc, lang, path: `servicios/${s.slug}`, image: foto(s.key).src,
        jsonLd: {
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'Service', '@id': url + '#servicio', name: p.h1, description: p.intro, url, serviceType: this.item().titulo,
              areaServed: { '@type': 'City', name: 'Lima' },
              provider: { '@type': 'AutoRepair', name: 'Jonny Motors', url: `${SITE.url}/${lang}` },
            },
            {
              '@type': 'FAQPage',
              mainEntity: p.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
            },
            {
              '@type': 'BreadcrumbList',
              itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Jonny Motors', item: `${SITE.url}/${lang}` },
                { '@type': 'ListItem', position: 2, name: this.item().titulo, item: url },
              ],
            },
          ],
        },
      });
    });
  }

  protected titulo(key: string): string {
    return this.t().servicios.items.find((i) => i.key === key)?.titulo ?? '';
  }

  protected reservar(categoria: string): void {
    this.intent.inspeccion.set(false);
    this.intent.categoria.set(categoria);
    this.router.navigate([this.i18n.path()], { fragment: 'cita' });
  }
}
