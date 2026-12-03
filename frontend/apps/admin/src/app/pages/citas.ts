import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { AdminApi, CitaAdmin, EstadoCita } from '@jm/data-access';

const ESTADOS: EstadoCita[] = ['Solicitada', 'Confirmada', 'Atendida', 'Cancelada', 'NoAsistio'];
const fmtDia = new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', weekday: 'long', day: 'numeric', month: 'long' });
const fmtHora = new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', hour: '2-digit', minute: '2-digit', hour12: false });
const fmtClave = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' });

/** Lunes 00:00 (Lima) de la semana que contiene la fecha. */
function inicioSemana(d: Date): Date {
  const [y, m, day] = fmtClave.format(d).split('-').map(Number);
  const local = new Date(Date.UTC(y, m - 1, day, 5)); // 00:00 Lima = 05:00 UTC
  const dow = (local.getUTCDay() + 6) % 7;
  return new Date(local.getTime() - dow * 864e5);
}

@Component({
  selector: 'jm-citas',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 class="text-5xl font-bold">Citas</h1>
        <p class="mt-2 text-muted">Semana del {{ rango() }}</p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <button type="button" class="jm-btn-ghost !px-4" (click)="mover(-7)" aria-label="Semana anterior">←</button>
        <button type="button" class="jm-btn-ghost !px-4" (click)="hoy()">Esta semana</button>
        <button type="button" class="jm-btn-ghost !px-4" (click)="mover(7)" aria-label="Semana siguiente">→</button>
        <label for="f-estado" class="sr-only">Estado</label>
        <select id="f-estado" class="jm-input !w-auto" [value]="estado()" (change)="estado.set($any($event.target).value)">
          <option value="">Todos los estados</option>
          @for (e of estados; track e) { <option [value]="e">{{ etiqueta(e) }}</option> }
        </select>
      </div>
    </div>

    @if (error()) { <p class="mt-8 text-red-500" role="alert">No se pudieron cargar las citas.</p> }
    @if (!cargando() && !porDia().length && !error()) { <p class="mt-12 text-muted">No hay citas en esta semana.</p> }

    @for (d of porDia(); track d.dia) {
      <h2 class="mt-12 mb-4 text-2xl font-bold first-letter:uppercase">{{ d.dia }}</h2>
      <ul class="divide-y divide-line overflow-hidden rounded-2xl border border-line">
        @for (c of d.citas; track c.id) {
          <li class="grid gap-4 bg-surface p-5 md:grid-cols-[5rem_1fr_auto] md:items-start">
            <span class="font-display text-3xl font-bold tabular-nums">{{ hora(c.fechaHora) }}</span>
            <div class="min-w-0">
              <p class="font-bold">{{ c.nombre }} <span class="font-normal text-muted">· {{ c.esInspeccion ? 'Inspección' : (c.servicio ?? 'Servicio') }}</span></p>
              <p class="mt-1 text-sm text-muted">
                <a class="jm-link" [href]="'tel:' + c.telefono">{{ c.telefono }}</a>
                · <a class="jm-link" [href]="whatsapp(c.telefono)" target="_blank" rel="noopener">WhatsApp</a>
                @if (c.email) { · <a class="jm-link" [href]="'mailto:' + c.email">{{ c.email }}</a> }
              </p>
              @if (c.placa || c.marcaModelo) { <p class="mt-1 text-sm">{{ c.marcaModelo }} <span class="font-bold">{{ c.placa }}</span></p> }
              @if (c.comentario) { <p class="mt-2 text-sm text-muted">{{ c.comentario }}</p> }
            </div>
            <div>
              <label class="sr-only" [for]="'e-' + c.id">Estado de la cita de {{ c.nombre }}</label>
              <select [id]="'e-' + c.id" class="jm-input !min-h-11 !w-auto !py-2" [value]="c.estado" (change)="cambiar(c, $any($event.target).value)">
                @for (e of estados; track e) { <option [value]="e">{{ etiqueta(e) }}</option> }
              </select>
            </div>
          </li>
        }
      </ul>
    }
  `,
})
export class Citas {
  private readonly api = inject(AdminApi);
  protected readonly estados = ESTADOS;
  protected readonly desde = signal(inicioSemana(new Date()));
  protected readonly estado = signal<EstadoCita | ''>('');
  protected readonly citas = signal<CitaAdmin[]>([]);
  protected readonly cargando = signal(true);
  protected readonly error = signal(false);

  protected readonly rango = computed(() => fmtDia.format(this.desde()));
  protected readonly porDia = computed(() => {
    const grupos = new Map<string, CitaAdmin[]>();
    for (const c of this.citas()) {
      const k = fmtDia.format(new Date(c.fechaHora));
      grupos.set(k, [...(grupos.get(k) ?? []), c]);
    }
    return [...grupos].map(([dia, citas]) => ({ dia, citas }));
  });

  constructor() {
    effect(() => this.cargar());
  }

  private cargar(): void {
    const desde = this.desde();
    const hasta = new Date(desde.getTime() + 7 * 864e5);
    this.cargando.set(true);
    this.error.set(false);
    this.api.citas(desde.toISOString(), hasta.toISOString(), this.estado()).subscribe({
      next: (c) => { this.citas.set(c); this.cargando.set(false); },
      error: () => { this.error.set(true); this.cargando.set(false); },
    });
  }

  protected mover(dias: number): void { this.desde.set(new Date(this.desde().getTime() + dias * 864e5)); }
  protected hoy(): void { this.desde.set(inicioSemana(new Date())); }
  protected hora(iso: string): string { return fmtHora.format(new Date(iso)); }
  protected etiqueta(e: EstadoCita): string { return e === 'NoAsistio' ? 'No asistió' : e; }

  protected whatsapp(tel: string): string {
    const digitos = tel.replace(/\D/g, '');
    return `https://wa.me/${digitos.length === 9 ? '51' + digitos : digitos}`;
  }

  protected cambiar(c: CitaAdmin, estado: EstadoCita): void {
    const anterior = c.estado;
    this.citas.update((l) => l.map((x) => (x.id === c.id ? { ...x, estado } : x)));
    this.api.cambiarEstadoCita(c.id, estado).subscribe({
      error: () => this.citas.update((l) => l.map((x) => (x.id === c.id ? { ...x, estado: anterior } : x))),
    });
  }
}
