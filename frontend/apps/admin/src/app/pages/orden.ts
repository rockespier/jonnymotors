import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AdminApi, AjusteCatalogo, AuthStore, EstadoOT, Moneda, OrdenDetalle, Servicio, TallerApi, TiempoReal, mediaUrl } from '@jm/data-access';
import { ETIQUETA_OT, fecha, fechaHora } from '../shared/formato';
import { PresupuestoEditor, catalogoParaPresupuesto } from './presupuesto-editor';

@Component({
  selector: 'jm-orden',
  imports: [RouterLink, FormsModule, PresupuestoEditor],
  providers: [TiempoReal],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a routerLink="/ordenes" class="jm-link text-sm font-bold">← Tablero</a>
    @if (orden(); as o) {
      <header class="mt-4 flex flex-wrap items-end justify-between gap-6">
        <div>
          <p class="jm-eyebrow">{{ o.numero }} · ingresó {{ f(o.fechaIngreso) }}</p>
          <h1 class="mt-2 text-5xl font-bold">{{ o.vehiculo.placa }} <span class="text-muted">{{ o.vehiculo.marca }} {{ o.vehiculo.modelo }}</span></h1>
          <p class="mt-2">
            <a [routerLink]="['/clientes', o.cliente.id]" class="jm-link font-bold">{{ o.cliente.nombre }}</a>
            @if (o.cliente.telefono1) { · <a class="jm-link" [href]="'tel:' + o.cliente.telefono1">{{ o.cliente.telefono1 }}</a> }
            @if (o.cliente.email) { · {{ o.cliente.email }} } @else { · <span class="text-amber-600">sin correo: no recibirá avisos ni podrá entrar al portal</span> }
          </p>
        </div>
        <div class="text-right">
          <p class="font-display text-3xl font-bold">{{ etiqueta[o.estado] }}</p>
          <button type="button" class="jm-link mt-1 text-sm font-bold" (click)="copiar(o.trackingUrl)">{{ copiado() ? 'Enlace copiado' : 'Copiar enlace de seguimiento' }}</button>
        </div>
      </header>

      @if (error()) { <p class="mt-6 rounded-xl bg-red-500/10 p-4 text-red-600" role="alert">{{ error() }}</p> }

      <div class="mt-10 grid gap-8 xl:grid-cols-[1fr_26rem]">
        <div class="space-y-8">
          @if (o.siguientesEstados.length) {
            <section class="rounded-2xl border border-line bg-surface p-5" aria-labelledby="estado-h">
              <h2 id="estado-h" class="text-2xl font-bold">Mover a</h2>
              <label class="jm-label mt-4" for="nota-estado">Nota para el cliente (opcional)</label>
              <input id="nota-estado" class="jm-input" [(ngModel)]="notaEstado" placeholder="p. ej. Ya está en el horno" />
              <div class="mt-4 flex flex-wrap gap-2">
                @for (e of o.siguientesEstados; track e) {
                  <button type="button" [class]="e === 'Cancelado' ? 'jm-btn-ghost !text-red-500' : 'jm-btn-primary'" (click)="mover(e)">{{ etiqueta[e] }}</button>
                }
              </div>
            </section>
          }

          <section aria-labelledby="pres-h">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <h2 id="pres-h" class="text-3xl font-bold">Presupuestos</h2>
              @if (puedeCrearPresupuesto()) {
                <div class="flex items-center gap-2">
                  <label for="moneda-p" class="sr-only">Moneda</label>
                  <select id="moneda-p" class="jm-input !w-auto" [(ngModel)]="moneda"><option value="PEN">Soles</option><option value="USD">Dólares</option></select>
                  <button type="button" class="jm-btn-primary" (click)="crearPresupuesto()">Nuevo presupuesto</button>
                </div>
              }
            </div>
            <div class="mt-4 space-y-6">
              @for (p of o.presupuestos; track p.id) {
                @if (p.estado !== 'Reemplazado' || verReemplazados()) {
                  <jm-presupuesto-editor [presupuesto]="p" [servicios]="servicios()" [ajustes]="ajustes()" (cambio)="cargar()" />
                }
              } @empty { <p class="text-muted">Aún no hay presupuesto.</p> }
              @if (reemplazados()) {
                <button type="button" class="jm-link text-sm font-bold" (click)="verReemplazados.set(!verReemplazados())">
                  {{ verReemplazados() ? 'Ocultar' : 'Ver' }} versiones anteriores ({{ reemplazados() }})
                </button>
              }
            </div>
          </section>

          <section class="rounded-2xl border border-line bg-surface p-5" aria-labelledby="datos-h">
            <h2 id="datos-h" class="text-2xl font-bold">Datos de la orden</h2>
            <form class="mt-4 grid gap-4 md:grid-cols-2" (ngSubmit)="guardarDatos()">
              <div><label class="jm-label" for="d-km">Kilometraje de ingreso</label><input id="d-km" name="km" type="number" class="jm-input" [(ngModel)]="datos.kilometraje" /></div>
              <div><label class="jm-label" for="d-fe">Entrega estimada</label><input id="d-fe" name="fe" type="date" class="jm-input" [(ngModel)]="datos.entrega" /></div>
              <div><label class="jm-label" for="d-as">Aseguradora</label><input id="d-as" name="as" class="jm-input" [(ngModel)]="datos.aseguradora" /></div>
              <div class="md:col-span-2"><label class="jm-label" for="d-nr">Notas de recepción (internas)</label><textarea id="d-nr" name="nr" rows="2" class="jm-input" [(ngModel)]="datos.notas"></textarea></div>
              <div class="md:col-span-2"><label class="jm-label" for="d-it">Informe técnico (lo ve el cliente)</label><textarea id="d-it" name="it" rows="4" class="jm-input" [(ngModel)]="datos.informe"></textarea></div>
              <div class="flex items-center gap-4"><button type="submit" class="jm-btn-ghost">Guardar datos</button> @if (guardado()) { <span class="text-sm text-emerald-600">Guardado</span> }</div>
            </form>
          </section>
        </div>

        <aside class="space-y-6">
          <section class="rounded-2xl border border-line bg-surface p-5" aria-labelledby="avance-h">
            <h2 id="avance-h" class="text-2xl font-bold">Registrar avance</h2>
            <form class="mt-4 space-y-3" (submit)="avance($event)">
              <label class="jm-label" for="av-nota">Nota</label>
              <textarea id="av-nota" name="nota" rows="3" class="jm-input" placeholder="Qué se hizo hoy"></textarea>
              <label class="jm-label" for="av-foto">Foto (opcional)</label>
              <input id="av-foto" name="foto" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" class="jm-input" />
              <label class="flex min-h-11 items-center gap-3"><input type="checkbox" name="visible" class="size-5" checked /> Visible para el cliente</label>
              <button type="submit" class="jm-btn-primary w-full" [disabled]="subiendo()">{{ subiendo() ? 'Subiendo…' : 'Publicar avance' }}</button>
            </form>
          </section>

          <section aria-labelledby="hist-h">
            <h2 id="hist-h" class="text-2xl font-bold">Historial</h2>
            <ol class="mt-4 space-y-4 border-l-2 border-line pl-5">
              @for (e of o.eventos; track e.id) {
                <li class="relative">
                  <span class="absolute top-1.5 -left-[1.6rem] size-3 rounded-full" [class]="e.visibleCliente ? 'bg-accent' : 'bg-line'"></span>
                  <p class="text-sm text-muted">{{ fh(e.fecha) }} · {{ etiqueta[e.estado] }} @if (!e.visibleCliente) { · interno }</p>
                  @if (e.nota) { <p>{{ e.nota }}</p> }
                  @if (e.foto) { <a [href]="media(e.foto)" target="_blank" rel="noopener"><img [src]="media(e.foto)" alt="Foto del avance" class="mt-2 aspect-[4/3] w-full rounded-lg object-cover" loading="lazy" /></a> }
                </li>
              }
            </ol>
          </section>
        </aside>
      </div>
    } @else if (!error()) {
      <p class="mt-8 text-muted">Cargando…</p>
    }
  `,
})
export class OrdenPage {
  readonly id = input.required<string>();
  private readonly api = inject(TallerApi);
  private readonly admin = inject(AdminApi);
  private readonly auth = inject(AuthStore);
  private readonly rt = inject(TiempoReal);
  protected readonly etiqueta = ETIQUETA_OT;
  protected readonly f = fecha;
  protected readonly fh = fechaHora;

  protected readonly orden = signal<OrdenDetalle | null>(null);
  protected readonly servicios = signal<Servicio[]>([]);
  protected readonly ajustes = signal<AjusteCatalogo[]>([]);
  protected readonly error = signal<string | null>(null);
  protected readonly copiado = signal(false);
  protected readonly subiendo = signal(false);
  protected readonly guardado = signal(false);
  protected readonly verReemplazados = signal(false);
  protected readonly reemplazados = computed(() => this.orden()?.presupuestos.filter((p) => p.estado === 'Reemplazado').length ?? 0);
  protected readonly puedeCrearPresupuesto = computed(() => {
    const o = this.orden();
    return !!o && o.estado !== 'Entregado' && o.estado !== 'Cancelado' && !o.presupuestos.some((p) => p.esEditable);
  });
  protected notaEstado = '';
  protected moneda: Moneda = 'PEN';
  protected datos = { kilometraje: null as number | null, entrega: '', aseguradora: '', notas: '', informe: '' };

  constructor() {
    catalogoParaPresupuesto(this.admin).subscribe((s) => this.servicios.set(s));
    this.api.ajustes().subscribe((a) => this.ajustes.set(a));
    effect(() => {
      this.id();
      this.cargar();
    });
    void this.rt.conectar(() => this.auth.sesion?.token, (c) => c.invoke('UnirseStaff'), (m) => m.id === Number(this.id()) && this.cargar());
  }

  cargar(): void {
    this.api.orden(Number(this.id())).subscribe({
      next: (o) => {
        this.orden.set(o);
        this.datos = {
          kilometraje: o.kilometrajeIngreso, aseguradora: o.aseguradora ?? '', notas: o.notasRecepcion ?? '', informe: o.informeTecnico ?? '',
          entrega: o.fechaEstimadaEntrega ? new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date(o.fechaEstimadaEntrega)) : '',
        };
      },
      error: (e) => this.error.set(e?.status === 404 ? 'La orden no existe.' : 'No se pudo cargar la orden.'),
    });
  }

  protected media(u: string): string { return mediaUrl(this.api.baseUrl, u) ?? u; }

  protected mover(e: EstadoOT): void {
    this.error.set(null);
    this.api.cambiarEstado(this.orden()!.id, e, this.notaEstado.trim() || null).subscribe({
      next: () => { this.notaEstado = ''; this.cargar(); },
      error: (err) => this.error.set(err?.error?.detail ?? 'No se pudo cambiar el estado.'),
    });
  }

  protected crearPresupuesto(): void {
    this.error.set(null);
    this.api.crearPresupuesto(this.orden()!.id, this.moneda).subscribe({
      next: () => this.cargar(),
      error: (err) => this.error.set(err?.error?.detail ?? 'No se pudo crear el presupuesto.'),
    });
  }

  protected avance(ev: Event): void {
    ev.preventDefault();
    const form = ev.target as HTMLFormElement;
    const datos = new FormData(form);
    const foto = datos.get('foto') as File | null;
    if (!String(datos.get('nota') ?? '').trim() && !foto?.size) return this.error.set('Escribe una nota o adjunta una foto.');
    if (!foto?.size) datos.delete('foto');
    datos.set('visibleCliente', datos.get('visible') ? 'true' : 'false');
    datos.delete('visible');
    this.subiendo.set(true);
    this.api.registrarAvance(this.orden()!.id, datos).subscribe({
      next: () => { this.subiendo.set(false); form.reset(); this.cargar(); },
      error: (err) => { this.subiendo.set(false); this.error.set(err?.error?.errors?.foto?.[0] ?? 'No se pudo publicar el avance.'); },
    });
  }

  protected guardarDatos(): void {
    const d = this.datos;
    this.api.actualizarOrden(this.orden()!.id, {
      kilometraje: d.kilometraje, aseguradora: d.aseguradora || null, notasRecepcion: d.notas || null, informeTecnico: d.informe || null,
      fechaEstimadaEntrega: d.entrega ? `${d.entrega}T18:00:00-05:00` : null,
    }).subscribe({ next: () => { this.guardado.set(true); setTimeout(() => this.guardado.set(false), 2000); }, error: () => this.error.set('No se pudieron guardar los datos.') });
  }

  protected async copiar(url: string): Promise<void> {
    try { await navigator.clipboard.writeText(url); this.copiado.set(true); setTimeout(() => this.copiado.set(false), 2000); } catch { this.error.set(`Enlace de seguimiento: ${url}`); }
  }
}
