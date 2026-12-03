import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { I18n } from '@jm/i18n';
import { BookingIntent } from '../shared/booking-intent';
import { Photo } from '../shared/photo';
import { useT } from '../shared/t';
import { servicioSlug, type FotoKey } from '../site.config';

@Component({
  selector: 'jm-services',
  imports: [Photo, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section id="servicios" class="jm-section bg-surface" aria-labelledby="servicios-title">
      <div class="jm-container grid gap-12 lg:grid-cols-12 lg:items-center">
        <div class="lg:col-span-6">
          <p class="jm-eyebrow">{{ t().servicios.eyebrow }}</p>
          <h2 id="servicios-title" class="mt-4 text-5xl leading-[0.92] font-bold md:text-7xl">{{ t().servicios.title }}</h2>

          <ul class="mt-10 border-t border-line">
            @for (s of t().servicios.items; track s.key; let i = $index) {
              <li class="border-b border-line">
                <button type="button" class="group flex min-h-16 w-full items-center gap-5 py-4 text-left" [attr.aria-expanded]="activo() === i" (click)="activo.set(i)" (mouseenter)="activo.set(i)">
                  <span class="font-display text-sm font-bold text-muted tabular-nums">0{{ i + 1 }}</span>
                  <span class="font-display text-2xl font-bold tracking-wide uppercase transition md:text-3xl" [class.text-accent]="activo() === i">{{ s.titulo }}</span>
                  <svg viewBox="0 0 24 24" class="ml-auto size-5 shrink-0 transition group-hover:translate-x-1" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
                </button>
                @if (activo() === i) {
                  <div class="pb-6 pl-10">
                    <div class="jm-zoom mb-5 aspect-[16/10] overflow-hidden rounded-xl lg:hidden">
                      <jm-photo [key]="asFoto(s.key)" [alt]="s.alt" sizes="100vw" class="h-full" />
                    </div>
                    <p class="text-muted">{{ s.texto }}</p>
                    <div class="mt-4 flex flex-wrap gap-x-8 gap-y-2">
                      <a [routerLink]="i18n.path('servicios/' + slug(s.key))" class="jm-link inline-flex min-h-11 items-center font-display text-sm font-bold tracking-[0.14em] text-accent uppercase">{{ t().servicioPagina.ver }} →</a>
                      <button type="button" class="jm-link inline-flex min-h-11 items-center font-display text-sm font-bold tracking-[0.14em] uppercase" (click)="reservar(s.cat)">{{ t().servicios.reservar }}</button>
                    </div>
                  </div>
                }
              </li>
            }
          </ul>
        </div>

        <div class="relative hidden aspect-[4/5] overflow-hidden rounded-2xl bg-surface-2 lg:col-span-6 lg:block">
          @for (s of t().servicios.items; track s.key; let i = $index) {
            <div class="absolute inset-0 transition-opacity duration-500" [class.opacity-0]="activo() !== i" [attr.aria-hidden]="activo() !== i">
              <jm-photo [key]="asFoto(s.key)" [alt]="activo() === i ? s.alt : ''" sizes="45vw" class="h-full" />
            </div>
          }
        </div>
      </div>
    </section>
  `,
})
export class Services {
  protected readonly t = useT();
  protected readonly activo = signal(0);
  private readonly intent = inject(BookingIntent);
  private readonly router = inject(Router);
  protected readonly i18n = inject(I18n);
  protected readonly slug = servicioSlug;
  protected readonly total = computed(() => this.t().servicios.items.length);

  protected asFoto(key: string): FotoKey {
    return key as FotoKey;
  }

  protected reservar(categoria: string): void {
    this.intent.inspeccion.set(false);
    this.intent.categoria.set(categoria);
    this.router.navigate([this.i18n.path()], { fragment: 'cita' });
  }
}
