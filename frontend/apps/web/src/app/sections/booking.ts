import { ChangeDetectionStrategy, Component, PLATFORM_ID, computed, effect, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { PublicApi, ServicioPublico, Slot, erroresDeCampo } from '@jm/data-access';
import { I18n } from '@jm/i18n';
import { BookingIntent } from '../shared/booking-intent';
import { Photo } from '../shared/photo';
import { useT } from '../shared/t';

/** Fecha YYYY-MM-DD en hora de Lima. */
function fechaLima(d: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(d);
}

@Component({
  selector: 'jm-booking',
  imports: [ReactiveFormsModule, Photo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section id="cita" class="jm-section bg-surface" aria-labelledby="cita-title">
      <div class="jm-container grid gap-12 lg:grid-cols-12">
        <div class="lg:col-span-7">
          <p class="jm-eyebrow">{{ t().cita.eyebrow }}</p>
          <h2 id="cita-title" class="mt-4 text-5xl leading-[0.92] font-bold md:text-7xl">{{ t().cita.title }}</h2>
          <p class="mt-6 text-lg text-muted">{{ t().cita.text }}</p>

          @if (exito(); as cuando) {
            <div class="mt-10 rounded-2xl border border-accent p-8" role="status">
              <h3 class="text-3xl font-bold">{{ t().cita.exitoTitulo }}</h3>
              <p class="mt-3 text-lg">{{ t().cita.exito(cuando) }}</p>
              <button type="button" class="jm-btn-ghost mt-6" (click)="reiniciar()">{{ t().cita.otra }}</button>
            </div>
          } @else {
            <form class="mt-10 grid gap-6 sm:grid-cols-2" [formGroup]="form" (ngSubmit)="enviar()" novalidate>
              <fieldset class="sm:col-span-2">
                <legend class="jm-label">{{ t().cita.tipo }}</legend>
                <div class="grid grid-cols-2 gap-2">
                  @for (op of [true, false]; track op) {
                    <label class="flex min-h-12 cursor-pointer items-center justify-center rounded-xl border font-display text-sm font-bold tracking-[0.08em] uppercase transition"
                           [class]="form.controls.esInspeccion.value === op ? 'border-accent bg-accent text-accent-fg' : 'border-line hover:border-fg'">
                      <input type="radio" class="sr-only" formControlName="esInspeccion" [value]="op" />
                      {{ op ? t().cita.inspeccion : t().cita.servicio }}
                    </label>
                  }
                </div>
              </fieldset>

              @if (!form.controls.esInspeccion.value) {
                <div class="sm:col-span-2">
                  <label for="c-servicio" class="jm-label">{{ t().cita.servicio }}</label>
                  <select id="c-servicio" class="jm-input" formControlName="servicioId" [attr.aria-invalid]="err('servicioId') ? true : null" aria-describedby="e-servicio">
                    <option [ngValue]="null" disabled>{{ t().cita.eligeServicio }}</option>
                    @for (s of servicios(); track s.id) { <option [ngValue]="s.id">{{ s.nombre }}</option> }
                  </select>
                  @if (err('servicioId'); as e) { <p id="e-servicio" class="mt-2 text-sm text-red-500">{{ e }}</p> }
                </div>
              }

              <div class="sm:col-span-2">
                <label for="c-fecha" class="jm-label">{{ t().cita.fecha }}</label>
                <input id="c-fecha" type="date" class="jm-input" formControlName="fecha" [min]="minFecha" [max]="maxFecha" aria-describedby="e-fecha" />
                @if (err('fecha'); as e) { <p id="e-fecha" class="mt-2 text-sm text-red-500">{{ e }}</p> }
              </div>

              <fieldset class="sm:col-span-2" aria-describedby="e-hora">
                <legend class="jm-label">{{ t().cita.hora }}</legend>
                @if (!fecha()) {
                  <p class="text-muted">{{ t().cita.eligeFecha }}</p>
                } @else if (cargandoSlots()) {
                  <p class="text-muted">{{ t().cita.cargandoHoras }}</p>
                } @else if (!slots().length) {
                  <p class="text-muted">{{ t().cita.sinHoras }}</p>
                } @else {
                  <div class="grid grid-cols-3 gap-2 sm:grid-cols-5">
                    @for (s of slots(); track s.inicio) {
                      <label class="flex min-h-12 cursor-pointer items-center justify-center rounded-xl border font-bold tabular-nums transition"
                             [class]="form.controls.fechaHora.value === s.inicio ? 'border-accent bg-accent text-accent-fg' : 'border-line hover:border-fg'">
                        <input type="radio" class="sr-only" formControlName="fechaHora" [value]="s.inicio" />
                        {{ hora(s.inicio) }}
                      </label>
                    }
                  </div>
                }
                @if (err('fechaHora'); as e) { <p id="e-hora" class="mt-2 text-sm text-red-500">{{ e }}</p> }
              </fieldset>

              <div>
                <label for="c-nombre" class="jm-label">{{ t().cita.nombre }}</label>
                <input id="c-nombre" class="jm-input" formControlName="nombre" autocomplete="name" maxlength="120" aria-describedby="e-nombre" />
                @if (err('nombre'); as e) { <p id="e-nombre" class="mt-2 text-sm text-red-500">{{ e }}</p> }
              </div>
              <div>
                <label for="c-telefono" class="jm-label">{{ t().cita.telefono }}</label>
                <input id="c-telefono" type="tel" class="jm-input" formControlName="telefono" autocomplete="tel" inputmode="tel" maxlength="20" aria-describedby="e-telefono" />
                @if (err('telefono'); as e) { <p id="e-telefono" class="mt-2 text-sm text-red-500">{{ e }}</p> }
              </div>
              <div class="sm:col-span-2">
                <label for="c-email" class="jm-label">{{ t().cita.email }}</label>
                <input id="c-email" type="email" class="jm-input" formControlName="email" autocomplete="email" maxlength="200" aria-describedby="h-email e-email" />
                <p id="h-email" class="mt-2 text-sm text-muted">{{ t().cita.emailAyuda }}</p>
                @if (err('email'); as e) { <p id="e-email" class="mt-1 text-sm text-red-500">{{ e }}</p> }
              </div>
              <div>
                <label for="c-placa" class="jm-label">{{ t().cita.placa }} <span class="normal-case">({{ t().cita.opcional }})</span></label>
                <input id="c-placa" class="jm-input uppercase" formControlName="placa" maxlength="12" autocomplete="off" />
              </div>
              <div>
                <label for="c-mm" class="jm-label">{{ t().cita.marcaModelo }} <span class="normal-case">({{ t().cita.opcional }})</span></label>
                <input id="c-mm" class="jm-input" formControlName="marcaModelo" maxlength="120" />
              </div>
              <div class="sm:col-span-2">
                <label for="c-com" class="jm-label">{{ t().cita.comentario }} <span class="normal-case">({{ t().cita.opcional }})</span></label>
                <textarea id="c-com" rows="3" class="jm-input" formControlName="comentario" maxlength="2000"></textarea>
              </div>

              @if (errorGeneral()) { <p class="text-red-500 sm:col-span-2" role="alert">{{ t().cita.errorGeneral }}</p> }

              <div class="sm:col-span-2">
                <button type="submit" class="jm-btn-primary w-full sm:w-auto" [disabled]="enviando()">{{ enviando() ? t().cita.enviando : t().cita.enviar }}</button>
              </div>
            </form>
          }
        </div>

        <div class="jm-zoom hidden overflow-hidden rounded-2xl bg-surface-2 lg:col-span-5 lg:block">
          <jm-photo key="cita" [alt]="t().cita.alt" sizes="40vw" position="85% 75%" class="h-full" />
        </div>
      </div>
    </section>
  `,
})
export class Booking {
  protected readonly t = useT();
  private readonly i18n = inject(I18n);
  private readonly api = inject(PublicApi);
  private readonly intent = inject(BookingIntent);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));

  protected readonly minFecha = fechaLima(new Date());
  protected readonly maxFecha = fechaLima(new Date(Date.now() + 30 * 864e5));

  protected readonly form = inject(FormBuilder).nonNullable.group({
    esInspeccion: [true],
    servicioId: this.nullableNumber(),
    fecha: ['', Validators.required],
    fechaHora: ['', Validators.required],
    nombre: ['', [Validators.required, Validators.maxLength(120)]],
    telefono: ['', [Validators.required, Validators.pattern(/^[+\d\s()-]{7,20}$/)]],
    email: ['', [Validators.required, Validators.email]],
    placa: [''],
    marcaModelo: [''],
    comentario: [''],
  });

  protected readonly servicios = signal<ServicioPublico[]>([]);
  protected readonly slots = signal<Slot[]>([]);
  protected readonly cargandoSlots = signal(false);
  protected readonly enviando = signal(false);
  protected readonly enviado = signal(false);
  protected readonly errorGeneral = signal(false);
  protected readonly exito = signal<string | null>(null);
  private readonly erroresServidor = signal<Record<string, string>>({});
  protected readonly fecha = toSignal(this.form.controls.fecha.valueChanges, { initialValue: '' });

  constructor() {
    if (!this.browser) return;
    effect(() => this.api.servicios(this.i18n.lang()).subscribe({ next: (s) => { this.servicios.set(s); this.aplicarIntencion(); } }));
    effect(() => {
      const f = this.fecha();
      this.form.controls.fechaHora.setValue('');
      this.slots.set([]);
      if (!f) return;
      this.cargandoSlots.set(true);
      this.api.disponibilidad(f).subscribe({
        next: (s) => { this.slots.set(s); this.cargandoSlots.set(false); },
        error: () => { this.slots.set([]); this.cargandoSlots.set(false); },
      });
    });
    // Precarga desde "Reservar este servicio" o el cotizador
    effect(() => {
      this.intent.categoria();
      this.intent.servicioId();
      this.intent.inspeccion();
      this.aplicarIntencion();
    });
    this.form.controls.esInspeccion.valueChanges.subscribe((insp) => {
      const c = this.form.controls.servicioId;
      c.setValidators(insp ? null : Validators.required);
      c.updateValueAndValidity();
    });
  }

  protected err(campo: string): string | null {
    const srv = this.erroresServidor()[campo];
    if (srv) return srv;
    const c = this.form.get(campo);
    if (!c || !this.enviado() || c.valid) return null;
    if (c.hasError('required')) return this.t().cita.requerido;
    if (campo === 'telefono') return this.t().cita.telefonoInvalido;
    if (campo === 'email') return this.t().cita.emailInvalido;
    return this.t().cita.requerido;
  }

  protected hora(iso: string): string {
    return this.i18n.date(iso, { hour: '2-digit', minute: '2-digit', hour12: false });
  }

  protected enviar(): void {
    this.enviado.set(true);
    this.erroresServidor.set({});
    this.errorGeneral.set(false);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.enviando.set(true);
    this.api.crearCita({
      fechaHora: v.fechaHora, nombre: v.nombre.trim(), telefono: v.telefono.trim(), email: v.email.trim() || null,
      placa: v.placa.trim() || null, marcaModelo: v.marcaModelo.trim() || null, comentario: v.comentario.trim() || null,
      servicioId: v.esInspeccion ? null : v.servicioId, esInspeccion: v.esInspeccion, idioma: this.i18n.lang(),
    }).subscribe({
      next: () => {
        this.enviando.set(false);
        this.exito.set(this.i18n.date(v.fechaHora, { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hour12: false }));
      },
      error: (e) => {
        this.enviando.set(false);
        const campos = erroresDeCampo(e);
        if (Object.keys(campos).length) {
          this.erroresServidor.set(campos);
          if (campos['fechaHora']) this.recargarSlots();
        } else {
          this.errorGeneral.set(true);
        }
      },
    });
  }

  protected reiniciar(): void {
    this.exito.set(null);
    this.enviado.set(false);
    this.form.reset();
  }

  private recargarSlots(): void {
    const f = this.form.controls.fecha.value;
    if (f) this.api.disponibilidad(f).subscribe((s) => this.slots.set(s));
  }

  private aplicarIntencion(): void {
    const cat = this.intent.categoria();
    const id = this.intent.servicioId() ?? (cat ? this.servicios().find((s) => s.categoria === cat)?.id ?? null : null);
    if (this.intent.inspeccion() === false) this.form.controls.esInspeccion.setValue(false);
    if (id) this.form.controls.servicioId.setValue(id);
  }

  private nullableNumber() {
    return [null as number | null];
  }
}
