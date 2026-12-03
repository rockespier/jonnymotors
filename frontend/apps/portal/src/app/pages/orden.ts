import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ClienteApi, ClienteSesion, MiOrden, Presupuesto, TiempoReal } from '@jm/data-access';
import { I18nPortal } from '../i18n';
import { LineaTiempo } from '../shared/linea-tiempo';

@Component({
  selector: 'jm-orden',
  imports: [RouterLink, FormsModule, LineaTiempo],
  providers: [TiempoReal],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t().orden;
    <a routerLink="/" class="jm-link inline-flex min-h-11 items-center text-sm font-bold">{{ t.volver }}</a>
    @if (orden(); as o) {
      <p class="mt-4 jm-eyebrow">{{ o.numero }} · <span class="text-emerald-600">● {{ t.enVivo }}</span></p>
      <h1 class="mt-2 text-6xl font-bold">{{ o.vehiculo.placa }}</h1>
      <p class="text-muted">{{ o.vehiculo.marca }} {{ o.vehiculo.modelo }} · {{ o.vehiculo.color }}</p>
      <dl class="mt-6 grid grid-cols-2 gap-4 text-sm">
        <div><dt class="text-muted">{{ t.ingreso }}</dt><dd class="font-bold">{{ i18n.fecha(o.fechaIngreso) }}</dd></div>
        @if (o.fechaEntrega) { <div><dt class="text-muted">{{ t.entregado }}</dt><dd class="font-bold">{{ i18n.fecha(o.fechaEntrega) }}</dd></div> }
        @else if (o.fechaEstimadaEntrega) { <div><dt class="text-muted">{{ t.entregaEstimada }}</dt><dd class="font-bold">{{ i18n.fecha(o.fechaEstimadaEntrega) }}</dd></div> }
      </dl>

      @if (pendiente(); as p) {
        <section class="mt-10 rounded-2xl border-2 border-accent bg-surface p-6" aria-labelledby="aprobar-h">
          <h2 id="aprobar-h" class="text-3xl font-bold">{{ t.pendiente }}</h2>
          <p class="mt-2 text-muted">{{ t.pendienteTexto }}</p>
          @if (p.observaciones) { <p class="mt-4 rounded-xl bg-surface-2 p-4"><span class="font-bold">{{ t.observaciones }}:</span> {{ p.observaciones }}</p> }
          <ul class="mt-6 divide-y divide-line border-y border-line">
            @for (i of p.items; track i.item) {
              <li class="flex items-center gap-4 py-4">
                <input type="checkbox" class="size-6 shrink-0 accent-[var(--color-accent)]" [id]="'it-' + i.item" [checked]="decisiones()[i.item] !== false" (change)="decidir(i.item, $any($event.target).checked)" />
                <label class="min-w-0 flex-1" [for]="'it-' + i.item">
                  <span class="block font-bold">{{ i.descripcion }}</span>
                  <span class="text-sm text-muted">{{ i.cantidad }} × {{ i18n.dinero(i.precioUnitario, p.moneda) }}</span>
                </label>
                <span class="whitespace-nowrap tabular-nums" [class.line-through]="decisiones()[i.item] === false" [class.text-muted]="decisiones()[i.item] === false">{{ i18n.dinero(i.total, p.moneda) }}</span>
              </li>
            }
          </ul>
          <p class="mt-4 flex justify-between gap-4 text-xl font-bold"><span>{{ t.totalAprobado }}</span><span class="whitespace-nowrap tabular-nums">{{ i18n.dinero(totalAprobado(), p.moneda) }}</span></p>
          @if (impuestos(p)) { <p class="text-right text-sm text-muted">{{ impuestos(p) }}</p> }
          <form class="mt-6 space-y-3" (ngSubmit)="responder(p)">
            <label class="jm-label" for="firma">{{ t.firma }}</label>
            <input id="firma" name="firma" class="jm-input" autocomplete="name" [(ngModel)]="firma" />
            @if (error()) { <p class="text-red-500" role="alert">{{ error() }}</p> }
            <button type="submit" class="jm-btn-primary w-full" [disabled]="enviando()">{{ enviando() ? t.enviandoResp : t.confirmar }}</button>
          </form>
        </section>
      }

      <section class="mt-12" aria-labelledby="avances-h">
        <h2 id="avances-h" class="jm-eyebrow mb-6">{{ t.avances }}</h2>
        <jm-linea-tiempo [estado]="o.estado" [pasos]="o.pasos" [eventos]="o.eventos" />
      </section>

      @if (o.informeTecnico) {
        <section class="mt-12" aria-labelledby="inf-h"><h2 id="inf-h" class="jm-eyebrow">{{ t.informe }}</h2><p class="mt-3 whitespace-pre-line">{{ o.informeTecnico }}</p></section>
      }

      @for (p of respondidos(); track p.id) {
        <section class="mt-12 rounded-2xl border border-line bg-surface p-6" [attr.aria-label]="t.presupuesto + ' ' + p.numero">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h2 class="text-2xl font-bold">{{ t.presupuesto }} {{ p.numero }}</h2>
            <span class="rounded-full bg-surface-2 px-3 py-1 text-sm font-bold">{{ i18n.t().presupuestos[p.estado] }}</span>
          </div>
          @if (p.firmaNombre && p.respondidoEn) { <p class="mt-1 text-sm text-muted">{{ t.respondido(p.firmaNombre, i18n.fecha(p.respondidoEn)) }}</p> }
          <ul class="mt-4 divide-y divide-line">
            @for (i of p.items; track i.item) {
              <li class="flex justify-between gap-4 py-3" [class.text-muted]="i.aprobado === false">
                <span>{{ i.descripcion }} @if (i.aprobado === false) { <span class="text-xs">({{ t.rechazado }})</span> }</span>
                <span class="whitespace-nowrap tabular-nums" [class.line-through]="i.aprobado === false">{{ i18n.dinero(i.total, p.moneda) }}</span>
              </li>
            }
          </ul>
          <p class="mt-3 flex justify-between border-t border-line pt-3 font-bold"><span>{{ t.total }}</span><span class="tabular-nums">{{ i18n.dinero(p.total, p.moneda) }}</span></p>
        </section>
      }
    } @else if (noEncontrada()) {
      <p class="mt-8 text-muted">{{ i18n.t().track.noEncontrado }}</p>
    }
  `,
})
export class Orden {
  readonly id = input.required<string>();
  protected readonly i18n = inject(I18nPortal);
  private readonly api = inject(ClienteApi);
  private readonly sesion = inject(ClienteSesion);
  private readonly rt = inject(TiempoReal);
  protected readonly orden = signal<MiOrden | null>(null);
  protected readonly noEncontrada = signal(false);
  protected readonly decisiones = signal<Record<number, boolean>>({});
  protected readonly enviando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected firma = '';

  protected readonly pendiente = computed(() => this.orden()?.presupuestos.find((p) => p.estado === 'Enviado') ?? null);
  protected readonly respondidos = computed(() => this.orden()?.presupuestos.filter((p) => p.estado !== 'Enviado' && p.estado !== 'Reemplazado') ?? []);
  /** Total con descuentos e impuestos proporcionales a lo aprobado (el servidor calcula el definitivo). */
  protected readonly totalAprobado = computed(() => {
    const p = this.pendiente();
    if (!p) return 0;
    const sub = p.items.filter((i) => this.decisiones()[i.item] !== false).reduce((s, i) => s + i.total, 0);
    return p.subtotal ? Math.round((sub / p.subtotal) * p.total * 100) / 100 : 0;
  });

  constructor() {
    effect(() => { this.id(); this.cargar(); });
    void this.rt.conectar(() => this.sesion.sesion?.token, (c) => c.invoke('SeguirOrden', Number(this.id())), () => this.cargar());
  }

  private cargar(): void {
    this.api.orden(Number(this.id())).subscribe({
      next: (o) => { this.orden.set(o); if (!this.firma) this.firma = this.sesion.sesion?.nombre ?? ''; },
      error: () => this.noEncontrada.set(true),
    });
  }

  protected impuestos(p: Presupuesto): string {
    return p.ajustes.filter((a) => a.tipo === 'Impuesto').map((a) => `${this.i18n.idioma() === 'en' ? 'Includes' : 'Incluye'} ${a.nombre}`).join(' · ');
  }

  protected decidir(item: number, ok: boolean): void {
    this.decisiones.update((d) => ({ ...d, [item]: ok }));
  }

  protected responder(p: Presupuesto): void {
    if (this.firma.trim().length < 3) return this.error.set(this.i18n.t().orden.errorFirma);
    this.enviando.set(true);
    this.error.set(null);
    this.api.responder(p.id, this.decisiones(), this.firma.trim()).subscribe({
      next: () => { this.enviando.set(false); this.decisiones.set({}); this.cargar(); },
      error: (e) => { this.enviando.set(false); this.error.set(e?.error?.detail ?? this.i18n.t().login.errorRed); },
    });
  }
}
