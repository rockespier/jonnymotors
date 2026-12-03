import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SwPush } from '@angular/service-worker';
import { ClienteApi, ClienteSesion, MiVehiculo } from '@jm/data-access';
import { I18nPortal } from '../i18n';

@Component({
  selector: 'jm-inicio',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t().inicio;
    <h1 class="text-5xl font-bold">{{ t.hola(nombre) }}</h1>
    @if (push.isEnabled) {
      <button type="button" class="jm-btn-ghost mt-6" (click)="activarAvisos()" [disabled]="avisos() === 'ok'">{{ avisos() === 'ok' ? t.avisosOk : t.avisos }}</button>
      @if (avisos() === 'error') { <p class="mt-2 text-sm text-red-500" role="alert">{{ t.avisosError }}</p> }
    }

    <h2 class="mt-12 jm-eyebrow">{{ t.autos }}</h2>
    <ul class="mt-4 space-y-5">
      @for (v of vehiculos(); track v.id) {
        @let activa = activaDe(v);
        <li class="rounded-2xl border border-line bg-surface p-6">
          <p class="font-display text-4xl font-bold">{{ v.placa }}</p>
          <p class="text-muted">{{ v.marca }} {{ v.modelo }} {{ v.anio }} @if (v.kilometraje) { · {{ v.kilometraje.toLocaleString() }} {{ t.km }} }</p>
          @if (activa) {
            <a [routerLink]="['/ordenes', activa.id]" class="jm-lift mt-5 flex items-center justify-between gap-4 rounded-xl bg-accent p-4 text-accent-fg">
              <span><span class="block text-xs font-bold tracking-[0.14em] uppercase opacity-70">{{ t.enTaller }} · {{ activa.numero }}</span>
                <span class="font-display text-2xl font-bold">{{ i18n.t().estados[activa.estado] }}</span></span>
              <span class="font-display text-sm font-bold uppercase">{{ t.verOrden }} →</span>
            </a>
          }
          @if (historial(v).length) {
            <details class="mt-4">
              <summary class="inline-flex min-h-11 cursor-pointer items-center font-bold">{{ t.historial }} ({{ historial(v).length }})</summary>
              <ul class="mt-2 divide-y divide-line">
                @for (o of historial(v); track o.id) {
                  <li><a [routerLink]="['/ordenes', o.id]" class="flex min-h-11 items-center justify-between py-2 hover:text-accent">
                    <span>{{ o.numero }} · {{ i18n.fecha(o.fechaIngreso) }}</span><span class="text-sm text-muted">{{ i18n.t().estados[o.estado] }}</span></a></li>
                }
              </ul>
            </details>
          }
        </li>
      } @empty {
        @if (cargado()) { <li class="text-muted">{{ t.sinAutos }}</li> }
      }
    </ul>
  `,
})
export class Inicio {
  protected readonly i18n = inject(I18nPortal);
  protected readonly push = inject(SwPush);
  private readonly api = inject(ClienteApi);
  protected readonly nombre = (inject(ClienteSesion).sesion?.nombre ?? '').split(' ')[0];
  protected readonly vehiculos = signal<MiVehiculo[]>([]);
  protected readonly cargado = signal(false);
  protected readonly avisos = signal<'no' | 'ok' | 'error'>('no');

  constructor() {
    this.api.vehiculos().subscribe((v) => { this.vehiculos.set(v); this.cargado.set(true); });
    if (this.push.isEnabled) this.push.subscription.subscribe((s) => s && this.avisos.set('ok'));
  }

  protected activaDe(v: MiVehiculo) { return v.ordenes.find((o) => o.estado !== 'Entregado' && o.estado !== 'Cancelado'); }
  protected historial(v: MiVehiculo) { return v.ordenes.filter((o) => o.estado === 'Entregado' || o.estado === 'Cancelado'); }

  protected activarAvisos(): void {
    this.api.clavePush().subscribe({
      next: async ({ publicKey }) => {
        if (!publicKey) return this.avisos.set('error');
        try {
          const sub = await this.push.requestSubscription({ serverPublicKey: publicKey });
          this.api.suscribirPush(sub.toJSON()).subscribe({ next: () => this.avisos.set('ok'), error: () => this.avisos.set('error') });
        } catch {
          this.avisos.set('error');
        }
      },
      error: () => this.avisos.set('error'),
    });
  }
}
