import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthStore, ESTADOS_OT, EstadoOT, OrdenTablero, TallerApi, TiempoReal, VehiculoBusqueda, erroresDeCampo } from '@jm/data-access';
import { Subject, debounceTime, switchMap } from 'rxjs';
import { COLOR_PRESUPUESTO, ETIQUETA_OT, ETIQUETA_PRESUPUESTO, fecha, hoyLima } from '../shared/formato';

@Component({
  selector: 'jm-ordenes',
  imports: [RouterLink, FormsModule],
  providers: [TiempoReal],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 class="text-5xl font-bold">Órdenes de trabajo</h1>
        <p class="mt-2 text-muted">{{ historial() ? 'Entregadas y canceladas.' : activas() + (activas() === 1 ? ' auto' : ' autos') + ' en el taller. Se actualiza solo.' }}</p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <label for="buscar-ot" class="sr-only">Buscar orden</label>
        <input id="buscar-ot" class="jm-input !w-64" placeholder="Placa, número o cliente" [ngModel]="q()" (ngModelChange)="q.set($event)" />
        <button type="button" class="jm-btn-ghost" (click)="alternarHistorial()">{{ historial() ? 'Ver tablero' : 'Historial' }}</button>
        <button type="button" class="jm-btn-primary" (click)="nueva.set(!nueva())">Nueva orden</button>
      </div>
    </div>

    @if (nueva()) {
      <section class="mt-8 rounded-2xl border border-line bg-surface p-6" aria-labelledby="nueva-ot">
        <h2 id="nueva-ot" class="text-2xl font-bold">Recibir un auto</h2>
        <div class="mt-5 grid gap-5 md:grid-cols-[18rem_1fr]">
          <div>
            <label class="jm-label" for="placa-ot">Placa</label>
            <input id="placa-ot" class="jm-input uppercase" autocomplete="off" placeholder="ABC123" [ngModel]="placa()" (ngModelChange)="buscarPlaca($event)" />
            <ul class="mt-2 space-y-1">
              @for (v of encontrados(); track v.id) {
                <li>
                  <button type="button" class="w-full rounded-lg border p-3 text-left transition hover:border-fg"
                    [class.border-accent]="elegido()?.id === v.id" [class.border-line]="elegido()?.id !== v.id" (click)="elegir(v)">
                    <span class="font-bold">{{ v.placa }}</span> · {{ v.marca }} {{ v.modelo }}<br />
                    <span class="text-sm text-muted">{{ v.cliente }}</span>
                    @if (v.ordenActiva) { <span class="block text-sm text-red-500">Ya tiene la orden {{ v.ordenActiva }}</span> }
                  </button>
                </li>
              }
            </ul>
            @if (placa().length >= 3 && !encontrados().length) {
              <p class="mt-3 text-sm text-muted">No está registrada. <a routerLink="/clientes/nuevo" class="jm-link font-bold">Registrar cliente y vehículo</a></p>
            }
          </div>
          @if (elegido(); as v) {
            <form class="grid gap-4 md:grid-cols-2" (ngSubmit)="crear()">
              <div><label class="jm-label" for="km-ot">Kilometraje</label><input id="km-ot" name="km" type="number" min="0" class="jm-input" [(ngModel)]="km" /></div>
              <div><label class="jm-label" for="fe-ot">Entrega estimada</label><input id="fe-ot" name="fe" type="date" [min]="hoy" class="jm-input" [(ngModel)]="entrega" /></div>
              <div class="md:col-span-2"><label class="jm-label" for="nr-ot">Notas de recepción</label>
                <textarea id="nr-ot" name="nr" rows="3" class="jm-input" placeholder="Estado al ingresar, objetos, pedido del cliente" [(ngModel)]="notas"></textarea></div>
              <div><label class="jm-label" for="as-ot">Aseguradora (opcional)</label><input id="as-ot" name="as" class="jm-input" [(ngModel)]="aseguradora" /></div>
              @if (error()) { <p class="text-red-500 md:col-span-2" role="alert">{{ error() }}</p> }
              <div class="flex gap-3 md:col-span-2">
                <button type="submit" class="jm-btn-primary" [disabled]="creando() || !!v.ordenActiva">Crear orden</button>
                <button type="button" class="jm-btn-ghost" (click)="nueva.set(false)">Cancelar</button>
              </div>
            </form>
          }
        </div>
      </section>
    }

    @if (historial()) {
      <div class="mt-8 overflow-x-auto rounded-2xl border border-line">
        <table class="w-full min-w-[760px] text-left">
          <thead class="bg-surface-2 font-display text-xs tracking-[0.14em] text-muted uppercase">
            <tr><th class="p-4">Orden</th><th class="p-4">Vehículo</th><th class="p-4">Cliente</th><th class="p-4">Ingreso</th><th class="p-4">Estado</th></tr>
          </thead>
          <tbody class="divide-y divide-line">
            @for (o of filtradas(); track o.id) {
              <tr class="bg-surface">
                <td class="p-4"><a [routerLink]="['/ordenes', o.id]" class="jm-link font-bold">{{ o.numero }}</a></td>
                <td class="p-4">{{ o.placa }} · {{ o.marca }} {{ o.modelo }}</td>
                <td class="p-4">{{ o.cliente }}</td>
                <td class="p-4">{{ f(o.fechaIngreso) }}</td>
                <td class="p-4">{{ etiqueta[o.estado] }}</td>
              </tr>
            } @empty { <tr><td colspan="5" class="p-6 text-muted">Sin resultados.</td></tr> }
          </tbody>
        </table>
      </div>
    } @else {
      <div class="mt-8 grid auto-cols-[minmax(10rem,1fr)] grid-flow-col gap-3 overflow-x-auto pb-4" role="list" aria-label="Tablero por estado">
        @for (col of columnas(); track col.estado) {
          <section class="flex min-w-0 flex-col rounded-2xl bg-surface-2 p-2" role="listitem" [attr.aria-label]="etiqueta[col.estado]">
            <h2 class="flex items-start justify-between gap-2 px-2 py-2 font-display text-xs leading-tight font-bold tracking-[0.1em] uppercase">
              {{ etiqueta[col.estado] }} <span class="rounded-full bg-bg px-2 text-muted tabular-nums">{{ col.ordenes.length }}</span>
            </h2>
            <ul class="mt-1 space-y-2">
              @for (o of col.ordenes; track o.id) {
                <li>
                  <a [routerLink]="['/ordenes', o.id]" class="jm-lift block rounded-xl border border-line bg-surface p-3 transition hover:border-fg">
                    <p class="text-xs whitespace-nowrap text-muted">{{ o.numero }}</p>
                    <p class="font-display text-xl font-bold">{{ o.placa }}</p>
                    <p class="text-sm">{{ o.marca }} {{ o.modelo }}</p>
                    <p class="truncate text-sm text-muted">{{ o.cliente }}</p>
                    @if (o.presupuesto) {
                      <span class="mt-2 inline-block rounded-full px-2 py-0.5 text-xs font-bold {{ colorP[o.presupuesto] }}">{{ etiquetaP[o.presupuesto] }}</span>
                    }
                    @if (o.fechaEstimadaEntrega) { <p class="mt-2 text-xs text-muted">Entrega: {{ f(o.fechaEstimadaEntrega) }}</p> }
                  </a>
                </li>
              } @empty { <li class="px-2 py-4 text-sm text-muted">—</li> }
            </ul>
          </section>
        }
      </div>
    }
    @if (cargaError()) { <p class="mt-6 text-red-500" role="alert">No se pudieron cargar las órdenes.</p> }
  `,
})
export class Ordenes {
  private readonly api = inject(TallerApi);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthStore);
  private readonly rt = inject(TiempoReal);
  protected readonly etiqueta = ETIQUETA_OT;
  protected readonly etiquetaP = ETIQUETA_PRESUPUESTO;
  protected readonly colorP = COLOR_PRESUPUESTO;
  protected readonly f = fecha;
  protected readonly hoy = hoyLima();

  protected readonly ordenes = signal<OrdenTablero[]>([]);
  protected readonly historial = signal(false);
  protected readonly q = signal('');
  protected readonly cargaError = signal(false);
  protected readonly filtradas = computed(() => {
    const t = this.q().trim().toUpperCase();
    return t ? this.ordenes().filter((o) => `${o.placa} ${o.numero} ${o.cliente}`.toUpperCase().includes(t)) : this.ordenes();
  });
  protected readonly activas = computed(() => this.ordenes().length);
  protected readonly columnas = computed(() =>
    ESTADOS_OT.filter((e) => e !== 'Entregado').map((estado) => ({ estado, ordenes: this.filtradas().filter((o) => o.estado === estado) })),
  );

  // Nueva orden
  protected readonly nueva = signal(false);
  protected readonly placa = signal('');
  protected readonly encontrados = signal<VehiculoBusqueda[]>([]);
  protected readonly elegido = signal<VehiculoBusqueda | null>(null);
  protected readonly creando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected km: number | null = null;
  protected entrega = '';
  protected notas = '';
  protected aseguradora = '';
  private readonly busqueda = new Subject<string>();

  constructor() {
    this.cargar();
    this.busqueda.pipe(debounceTime(250), switchMap((p) => this.api.buscarVehiculos(p))).subscribe((r) => this.encontrados.set(r));
    void this.rt.conectar(() => this.auth.sesion?.token, (c) => c.invoke('UnirseStaff'), () => this.cargar());
  }

  private cargar(): void {
    this.api.ordenes(this.historial()).subscribe({
      next: (o) => { this.ordenes.set(o); this.cargaError.set(false); },
      error: () => this.cargaError.set(true),
    });
  }

  protected alternarHistorial(): void {
    this.historial.update((h) => !h);
    this.cargar();
  }

  protected buscarPlaca(p: string): void {
    this.placa.set(p);
    this.elegido.set(null);
    if (p.replace(/[^a-z0-9]/gi, '').length >= 3) this.busqueda.next(p);
    else this.encontrados.set([]);
  }

  protected elegir(v: VehiculoBusqueda): void {
    this.elegido.set(v);
    this.km = v.kilometraje;
    this.error.set(null);
  }

  protected crear(): void {
    const v = this.elegido();
    if (!v) return;
    this.creando.set(true);
    this.api.crearOrden({
      vehiculoId: v.id, kilometraje: this.km, notasRecepcion: this.notas || null, aseguradora: this.aseguradora || null,
      fechaEstimadaEntrega: this.entrega ? `${this.entrega}T18:00:00-05:00` : null,
    }).subscribe({
      next: (r) => this.router.navigate(['/ordenes', r.id]),
      error: (e) => { this.creando.set(false); this.error.set(Object.values(erroresDeCampo(e))[0] ?? 'No se pudo crear la orden.'); },
    });
  }

  protected etiquetaEstado(e: EstadoOT): string { return ETIQUETA_OT[e]; }
}
