import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { I18n } from '@jm/i18n';
import { Photo } from '../shared/photo';
import { useT } from '../shared/t';
import { SITE, whatsappUrl } from '../site.config';

@Component({
  selector: 'jm-hero',
  imports: [RouterLink, Photo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="relative isolate flex min-h-[calc(100svh-4.5rem)] items-end overflow-hidden bg-black text-white" data-enter aria-labelledby="hero-title">
      <div class="absolute inset-0 -z-10" data-enter-media>
        @if (video) {
          <!-- VIDEO DEL CLIENTE: SITE.heroVideo (mp4 sin audio). La foto queda como póster. -->
          <video class="h-full w-full object-cover" autoplay muted loop playsinline [poster]="poster" aria-hidden="true">
            <source [src]="video" type="video/mp4" />
          </video>
        } @else {
          <jm-photo key="hero" [alt]="t().hero.alt" sizes="100vw" [eager]="true" class="h-full" position="60% 60%" />
        }
      </div>
      <div class="absolute inset-0 -z-10 bg-[linear-gradient(to_top,rgba(0,0,0,0.88)_0%,rgba(0,0,0,0.55)_45%,rgba(0,0,0,0.15)_100%)]"></div>

      <div class="jm-container pb-16 md:pb-24">
        <p class="jm-eyebrow !text-white/75" data-enter-item>{{ t().hero.eyebrow }}</p>
        <h1 id="hero-title" class="mt-5 max-w-5xl text-[clamp(3rem,8vw,7.5rem)] leading-[0.88] font-bold" data-enter-item>{{ t().hero.title }}</h1>
        <p class="mt-7 max-w-2xl text-lg text-white/80 md:text-xl" data-enter-item>{{ t().hero.lead }}</p>
        <div class="mt-10 flex flex-col gap-3 sm:flex-row sm:gap-4" data-enter-item>
          <a [routerLink]="i18n.path()" fragment="cita" class="jm-btn bg-brand-yellow text-black hover:brightness-110">{{ t().hero.cta }}</a>
          <a [href]="whatsapp()" target="_blank" rel="noopener" class="jm-btn border border-white/40 text-white hover:border-white">{{ t().hero.whatsapp }}</a>
        </div>
      </div>
    </section>
  `,
})
export class Hero {
  protected readonly i18n = inject(I18n);
  protected readonly t = useT();
  protected readonly video = SITE.heroVideo;
  protected readonly poster = 'assets/img/photo-f29171275.jpg';
  protected readonly whatsapp = computed(() => whatsappUrl(this.t().hero.whatsappTexto));
}
