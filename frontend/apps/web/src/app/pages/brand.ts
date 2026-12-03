import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { I18n } from '@jm/i18n';
import { map } from 'rxjs';
import { Photo } from '../shared/photo';
import { Seo } from '../shared/seo';
import { useT } from '../shared/t';
import { MARCAS, foto, servicioSlug } from '../site.config';

@Component({
  selector: 'jm-brand-page',
  imports: [RouterLink, Photo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (marca(); as m) {
      <section class="relative isolate flex min-h-[calc(100svh-4.5rem)] items-end overflow-hidden bg-black text-white" data-enter aria-labelledby="marca-title">
        <div class="absolute inset-0 -z-10" data-enter-media>
          <jm-photo [key]="m.foto" [alt]="t().marca.alt(m.nombre)" sizes="100vw" [eager]="true" class="h-full" />
        </div>
        <div class="absolute inset-0 -z-10 bg-[linear-gradient(to_top,rgba(0,0,0,0.9)_0%,rgba(0,0,0,0.5)_50%,rgba(0,0,0,0.1)_100%)]"></div>
        <div class="jm-container pb-16 md:pb-24">
          <p class="jm-eyebrow !text-white/75" data-enter-item>{{ t().marca.eyebrow }}</p>
          <h1 id="marca-title" class="mt-5 max-w-5xl text-[clamp(3rem,8vw,7rem)] leading-[0.88] font-bold" data-enter-item>{{ t().marca.title(m.nombre) }}</h1>
          <p class="mt-7 max-w-2xl text-lg text-white/80 md:text-xl" data-enter-item>{{ t().marca.text(m.nombre) }}</p>
          <div class="mt-10 flex flex-col gap-3 sm:flex-row" data-enter-item>
            <a [routerLink]="i18n.path()" fragment="cita" class="jm-btn bg-brand-yellow text-black hover:brightness-110">{{ t().hero.cta }}</a>
          </div>
        </div>
      </section>

      <section class="jm-section" aria-labelledby="marca-servicios">
        <div class="jm-container">
          <h2 id="marca-servicios" class="max-w-4xl text-5xl leading-[0.92] font-bold md:text-7xl">{{ t().marca.servicios(m.nombre) }}</h2>
          <ul class="mt-14 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            @for (s of t().servicios.items; track s.key) {
              <li>
                <a [routerLink]="i18n.path('servicios/' + slugServicio(s.key))" class="jm-lift group block h-full w-full rounded-2xl border border-line bg-surface p-8 text-left transition hover:border-fg">
                  <h3 class="text-3xl font-bold">{{ s.titulo }}</h3>
                  <p class="mt-3 text-muted">{{ s.texto }}</p>
                  <span class="jm-link mt-6 inline-block font-display text-sm font-bold tracking-[0.14em] uppercase">{{ t().servicioPagina.ver }} →</span>
                </a>
              </li>
            }
          </ul>
          <h2 class="mt-20 jm-eyebrow">{{ t().marca.otras }}</h2>
          <ul class="mt-4 flex flex-wrap gap-x-8 gap-y-2">
            @for (o of otras(); track o.slug) {
              <li><a [routerLink]="i18n.path('marcas/' + o.slug)" class="jm-link inline-flex min-h-11 items-center font-display text-3xl font-bold uppercase">{{ o.nombre }}</a></li>
            }
          </ul>
        </div>
      </section>
    }
  `,
})
export class BrandPage {
  protected readonly i18n = inject(I18n);
  protected readonly t = useT();
  private readonly router = inject(Router);
  private readonly slug = toSignal(inject(ActivatedRoute).paramMap.pipe(map((p) => p.get('slug'))));
  protected readonly slugServicio = servicioSlug;
  protected readonly marca = computed(() => MARCAS.find((m) => m.slug === this.slug()) ?? null);
  protected readonly otras = computed(() => MARCAS.filter((m) => m.slug !== this.slug()));

  constructor() {
    const seo = inject(Seo);
    effect(() => {
      const m = this.marca();
      if (!m) {
        this.router.navigate([this.i18n.path()]);
        return;
      }
      seo.set({
        title: this.t().meta.brandTitle(m.nombre), description: this.t().meta.brandDesc(m.nombre),
        lang: this.i18n.lang(), path: `marcas/${m.slug}`, image: foto(m.foto).src,
      });
    });
  }
}
