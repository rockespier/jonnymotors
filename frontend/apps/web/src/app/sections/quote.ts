import { ChangeDetectionStrategy, Component, PLATFORM_ID, effect, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { Router } from '@angular/router';
import { Cotizacion, PublicApi, Segmento, ServicioPublico } from '@jm/data-access';
import { I18n } from '@jm/i18n';
import { BookingIntent } from '../shared/booking-intent';
import { useT } from '../shared/t';

@Component({
  selector: 'jm-quote',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section id="cotizar" class="jm-section" aria-labelledby="cotizar-title">
      <div class="jm-container grid gap-12 lg:grid-cols-12 lg:items-center">
        <div class="lg:col-span-6">
          <p class="jm-eyebrow">{{ t().cotizador.eyebrow }}</p>
          <h2 id="cotizar-title" class="mt-4 text-5xl leading-[0.92] font-bold md:text-7xl">{{ t().cotizador.title }}</h2>
          <p class="mt-6 text-lg text-muted">{{ t().cotizador.text }}</p>

          <div class="mt-10 space-y-8">
            <div>
              <label for="q-servicio" class="jm-label">{{ t().cotizador.servicio }}</label>
              <select id="q-servicio" class="jm-input" [value]="servicioId() ?? ''" (change)="elegirServicio($event)">
                <option value="" disabled>{{ t().cotizador.elige }}</option>
                @for (s of servicios(); track s.id) { <option [value]="s.id">{{ s.nombre }}</option> }
              </select>
            </div>
            <fieldset>
              <legend class="jm-label">{{ t().cotizador.segmento }}</legend>
              <div class="grid grid-cols-1 gap-2 sm:grid-cols-3">
                @for (seg of segmentos; track seg) {
                  <label class="flex min-h-12 cursor-pointer items-center justify-center rounded-xl border px-3 text-center font-display text-sm font-bold tracking-[0.08em] uppercase transition"
                         [class]="segmento() === seg ? 'border-accent bg-accent text-accent-fg' : 'border-line hover:border-fg'">
                    <input type="radio" name="q-seg" class="sr-only" [value]="seg" [checked]="segmento() === seg" (change)="segmento.set(seg)" />
                    {{ t().cotizador.segmentos[seg] }}
                  </label>
                }
              </div>
            </fieldset>
          </div>
        </div>

        <div class="flex min-h-80 flex-col justify-between rounded-2xl bg-black p-8 text-white md:p-12 lg:col-span-6" aria-live="polite">
          <p class="jm-eyebrow !text-white/60">{{ t().cotizador.rango }}</p>
          <div class="my-10">
            @if (cargando()) {
              <p class="text-2xl text-white/70">{{ t().cotizador.cargando }}</p>
            } @else if (error()) {
              <p class="text-xl text-white/80">{{ t().cotizador.error }}</p>
            } @else if (cotizacion(); as c) {
              <p class="font-display text-[clamp(3rem,7vw,6rem)] leading-none font-bold text-brand-yellow" data-assumed>
                {{ i18n.money(c.desde, c.moneda) }}@if (c.hasta > c.desde) {<span class="text-white/50"> – </span>{{ i18n.money(c.hasta, c.moneda) }}}
              </p>
            } @else {
              <p class="font-display text-[clamp(3rem,7vw,6rem)] leading-none font-bold text-white/25">S/ —</p>
            }
          </div>
          <button type="button" class="jm-btn w-full bg-brand-yellow text-black hover:brightness-110 sm:w-auto sm:self-start" [disabled]="!servicioId()" (click)="agendar()">{{ t().cotizador.agendar }}</button>
        </div>
      </div>
    </section>
  `,
})
export class Quote {
  protected readonly i18n = inject(I18n);
  protected readonly t = useT();
  protected readonly segmentos: Segmento[] = ['compacto', 'sedan-suv', 'premium-4x4'];
  protected readonly servicios = signal<ServicioPublico[]>([]);
  protected readonly servicioId = signal<number | null>(null);
  protected readonly segmento = signal<Segmento>('sedan-suv');
  protected readonly cotizacion = signal<Cotizacion | null>(null);
  protected readonly cargando = signal(false);
  protected readonly error = signal(false);
  private readonly api = inject(PublicApi);
  private readonly intent = inject(BookingIntent);
  private readonly router = inject(Router);

  constructor() {
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
    effect(() => this.api.servicios(this.i18n.lang()).subscribe({ next: (s) => this.servicios.set(s) }));
    effect(() => {
      const id = this.servicioId();
      const seg = this.segmento();
      if (!id) return;
      this.cargando.set(true);
      this.error.set(false);
      this.api.cotizacion(id, seg).subscribe({
        next: (c) => { this.cotizacion.set(c); this.cargando.set(false); },
        error: () => { this.error.set(true); this.cargando.set(false); },
      });
    });
  }

  protected elegirServicio(e: Event): void {
    this.servicioId.set(Number((e.target as HTMLSelectElement).value) || null);
  }

  protected agendar(): void {
    this.intent.inspeccion.set(false);
    this.intent.servicioId.set(this.servicioId());
    this.router.navigate([this.i18n.path()], { fragment: 'cita' });
  }
}
