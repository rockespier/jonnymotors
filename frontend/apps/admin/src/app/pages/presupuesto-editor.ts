import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminApi, AjusteCatalogo, Moneda, Presupuesto, Servicio, TallerApi } from '@jm/data-access';
import { Observable } from 'rxjs';
import { COLOR_PRESUPUESTO, ETIQUETA_PRESUPUESTO, dinero, fechaHora } from '../shared/formato';

/** Un presupuesto: editable en borrador; en solo lectura muestra la respuesta del cliente por ítem. */
@Component({
  selector: 'jm-presupuesto-editor',
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let p = presupuesto();
    <article class="rounded-2xl border border-line bg-surface">
      <header class="flex flex-wrap items-center justify-between gap-3 border-b border-line p-5">
        <div>
          <h3 class="text-2xl font-bold">{{ p.numero }} <span class="text-base font-normal text-muted">v{{ p.version }} · {{ p.moneda }}</span></h3>
          @if (p.respondidoEn) { <p class="text-sm text-muted">Respondió {{ p.firmaNombre }} · {{ fh(p.respondidoEn) }}</p> }
          @else if (p.enviadoEn) { <p class="text-sm text-muted">Enviado {{ fh(p.enviadoEn) }}</p> }
        </div>
        <span class="rounded-full px-3 py-1 text-sm font-bold {{ color[p.estado] }}">{{ etiqueta[p.estado] }}</span>
      </header>

      <div class="overflow-x-auto">
        <table class="w-full min-w-[640px] text-left">
          <thead class="font-display text-xs tracking-[0.14em] text-muted uppercase">
            <tr><th class="p-3 pl-5">#</th><th class="p-3">Descripción</th><th class="p-3 text-right">Cant.</th><th class="p-3 text-right">P. unit.</th><th class="p-3 text-right">Total</th><th class="p-3 pr-5"><span class="sr-only">Acción</span></th></tr>
          </thead>
          <tbody class="divide-y divide-line">
            @for (i of p.items; track i.item) {
              <tr [class.opacity-50]="i.aprobado === false">
                <td class="p-3 pl-5 text-muted tabular-nums">{{ i.item }}</td>
                <td class="p-3">{{ i.descripcion }} <span class="text-xs text-muted">{{ i.tipo }}</span>
                  @if (i.aprobado === false) { <span class="ml-2 text-xs font-bold text-red-500">Rechazado</span> }
                  @if (i.aprobado === true) { <span class="ml-2 text-xs font-bold text-emerald-600">Aprobado</span> }
                </td>
                <td class="p-3 text-right tabular-nums">{{ i.cantidad }}</td>
                <td class="p-3 text-right tabular-nums">{{ d(i.precioUnitario) }}</td>
                <td class="p-3 text-right tabular-nums">{{ d(i.total) }}</td>
                <td class="p-3 pr-5 text-right">
                  @if (p.esEditable) { <button type="button" class="jm-link text-sm font-bold text-red-500" (click)="correr(api.quitarItem(p.id, i.item))" [attr.aria-label]="'Quitar ' + i.descripcion">Quitar</button> }
                </td>
              </tr>
            } @empty {
              <tr><td colspan="6" class="p-5 text-muted">Sin ítems. Agrega servicios del catálogo o una línea libre.</td></tr>
            }
          </tbody>
        </table>
      </div>

      @if (p.esEditable) {
        <form class="grid gap-3 border-t border-line p-5 md:grid-cols-[1fr_6rem_9rem_auto] md:items-end" (ngSubmit)="agregar()">
          <div>
            <label class="jm-label" [for]="'srv-' + p.id">Servicio del catálogo o línea libre</label>
            <select [id]="'srv-' + p.id" name="srv" class="jm-input" [(ngModel)]="servicioId">
              <option [ngValue]="null">— Línea libre —</option>
              @for (s of servicios(); track s.id) { <option [ngValue]="s.id">{{ s.nombreEs }} · {{ s.moneda }} {{ s.precio }}</option> }
            </select>
            @if (servicioId === null) {
              <input name="desc" class="jm-input mt-2" placeholder="Descripción (p. ej. Pastillas de freno delanteras)" [(ngModel)]="descripcion" [attr.aria-label]="'Descripción'" />
              <select name="tipo" class="jm-input mt-2" [(ngModel)]="tipo" aria-label="Tipo"><option value="Servicio">Mano de obra / servicio</option><option value="Repuesto">Repuesto</option><option value="Otro">Otro</option></select>
            }
          </div>
          <div><label class="jm-label" [for]="'cant-' + p.id">Cantidad</label><input [id]="'cant-' + p.id" name="cant" type="number" min="0.01" step="0.01" class="jm-input" [(ngModel)]="cantidad" /></div>
          <div><label class="jm-label" [for]="'pre-' + p.id">Precio ({{ p.moneda }})</label><input [id]="'pre-' + p.id" name="pre" type="number" min="0" step="0.01" class="jm-input" [placeholder]="servicioId ? 'Del catálogo' : ''" [(ngModel)]="precio" /></div>
          <button type="submit" class="jm-btn-primary">Agregar</button>
        </form>
      }

      <dl class="space-y-2 border-t border-line p-5 text-right tabular-nums">
        <div class="flex justify-end gap-6"><dt class="text-muted">Subtotal</dt><dd class="w-32">{{ d(p.subtotal) }}</dd></div>
        @for (a of p.ajustes; track a.id) {
          <div class="flex items-center justify-end gap-6">
            <dt class="text-muted">
              @if (p.esEditable) { <button type="button" class="mr-2 text-xs font-bold text-red-500" (click)="correr(api.quitarAjuste(p.id, a.id))" [attr.aria-label]="'Quitar ' + a.nombre">Quitar</button> }
              {{ a.nombre }} {{ a.aplicacion === 'Porcentaje' ? a.valor + '%' : '' }}
            </dt>
            <dd class="w-32">{{ a.tipo === 'Descuento' ? '−' : '' }}{{ d(a.monto) }}</dd>
          </div>
        }
        <div class="flex justify-end gap-6 text-xl font-bold"><dt>Total</dt><dd class="w-32">{{ d(p.total) }}</dd></div>
      </dl>

      @if (p.esEditable) {
        <div class="grid gap-4 border-t border-line p-5 md:grid-cols-2">
          <div>
            <label class="jm-label" [for]="'aj-' + p.id">Agregar descuento o impuesto</label>
            <div class="flex gap-2">
              <select [id]="'aj-' + p.id" class="jm-input" [(ngModel)]="ajusteId">
                <option [ngValue]="null">Elegir…</option>
                @for (a of ajustesDisponibles(); track a.id) { <option [ngValue]="a.id">{{ a.nombre }} ({{ a.aplicacion === 'Porcentaje' ? a.valor + '%' : a.valor }})</option> }
              </select>
              <button type="button" class="jm-btn-ghost" [disabled]="!ajusteId" (click)="ajusteId && correr(api.agregarAjuste(p.id, ajusteId)); ajusteId = null">Aplicar</button>
            </div>
          </div>
          <div>
            <label class="jm-label" [for]="'obs-' + p.id">Observaciones para el cliente</label>
            <textarea [id]="'obs-' + p.id" rows="2" class="jm-input" [ngModel]="p.observaciones" (blur)="guardarObs($any($event.target).value)"></textarea>
          </div>
        </div>
      } @else if (p.observaciones) {
        <p class="border-t border-line p-5 text-muted">{{ p.observaciones }}</p>
      }

      @if (error()) { <p class="px-5 pb-3 text-red-500" role="alert">{{ error() }}</p> }

      <footer class="flex flex-wrap gap-3 border-t border-line p-5">
        @if (p.esEditable) {
          <button type="button" class="jm-btn-primary" [disabled]="!p.items.length" (click)="enviar()">Enviar al cliente</button>
        } @else if (p.estado !== 'Reemplazado') {
          <button type="button" class="jm-btn-ghost" (click)="correr(api.nuevaVersion(p.id))">Crear nueva versión</button>
        }
      </footer>
    </article>
  `,
})
export class PresupuestoEditor {
  protected readonly api = inject(TallerApi);
  readonly presupuesto = input.required<Presupuesto>();
  readonly servicios = input.required<Servicio[]>();
  readonly ajustes = input.required<AjusteCatalogo[]>();
  readonly cambio = output<void>();

  protected readonly etiqueta = ETIQUETA_PRESUPUESTO;
  protected readonly color = COLOR_PRESUPUESTO;
  protected readonly fh = fechaHora;
  protected readonly error = signal<string | null>(null);
  protected readonly ajustesDisponibles = computed(() => {
    const usados = new Set(this.presupuesto().ajustes.map((a) => a.nombre));
    return this.ajustes().filter((a) => a.activo && !usados.has(a.abreviatura));
  });

  protected servicioId: number | null = null;
  protected descripcion = '';
  protected tipo = 'Servicio';
  protected cantidad = 1;
  protected precio: number | null = null;
  protected ajusteId: number | null = null;

  protected d(v: number): string { return dinero(v, this.presupuesto().moneda as Moneda); }

  protected correr(obs: Observable<unknown>): void {
    this.error.set(null);
    obs.subscribe({ next: () => this.cambio.emit(), error: (e) => this.error.set(e?.error?.detail ?? 'No se pudo completar la acción.') });
  }

  protected agregar(): void {
    if (this.servicioId === null && (!this.descripcion.trim() || this.precio === null)) {
      this.error.set('Indica la descripción y el precio de la línea libre.');
      return;
    }
    this.correr(this.api.agregarItem(this.presupuesto().id, {
      servicioId: this.servicioId, descripcion: this.servicioId ? null : this.descripcion, tipo: this.tipo,
      cantidad: this.cantidad, precioUnitario: this.precio, moneda: this.presupuesto().moneda,
    }));
    this.descripcion = '';
    this.precio = null;
    this.cantidad = 1;
  }

  protected guardarObs(v: string): void {
    if ((v || null) !== this.presupuesto().observaciones) this.correr(this.api.observaciones(this.presupuesto().id, v || null));
  }

  protected enviar(): void {
    this.correr(this.api.enviarPresupuesto(this.presupuesto().id));
  }
}

/** Catálogo para el selector de ítems (activos, sin componentes de paquete). */
export function catalogoParaPresupuesto(admin: AdminApi): Observable<Servicio[]> {
  return new Observable<Servicio[]>((sub) =>
    admin.servicios().subscribe({ next: (s) => { sub.next(s.filter((x) => x.activo && !x.paqueteId)); sub.complete(); }, error: (e) => sub.error(e) }),
  );
}
