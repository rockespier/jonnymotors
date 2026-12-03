import { ChangeDetectionStrategy, Component, effect, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ClienteApi, TiempoReal, TrackPublico } from '@jm/data-access';
import { I18nPortal } from '../i18n';
import { LineaTiempo } from '../shared/linea-tiempo';

/** Seguimiento público con el enlace del correo: /track/OT-2026-00001?t=token (sin ingresar). */
@Component({
  selector: 'jm-track',
  imports: [RouterLink, LineaTiempo],
  providers: [TiempoReal],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (datos(); as d) {
      <p class="jm-eyebrow">{{ i18n.t().track.titulo }} · {{ d.numero }}</p>
      <h1 class="mt-2 text-6xl font-bold">{{ d.vehiculo.placa }}</h1>
      <p class="text-muted">{{ d.vehiculo.marca }} {{ d.vehiculo.modelo }}</p>
      <p class="mt-4 font-display text-3xl font-bold text-accent">{{ i18n.t().estados[d.estado] }}</p>
      @if (d.fechaEstimadaEntrega && !d.fechaEntrega) { <p class="text-muted">{{ i18n.t().orden.entregaEstimada }}: {{ i18n.fecha(d.fechaEstimadaEntrega) }}</p> }
      @if (d.presupuestoPendiente) {
        <div class="mt-8 rounded-2xl border-2 border-accent bg-surface p-5">
          <p class="font-bold">{{ i18n.t().track.pendiente }}</p>
          <a routerLink="/ingresar" class="jm-btn-primary mt-4">{{ i18n.t().track.ingresarAprobar }}</a>
        </div>
      }
      <div class="mt-12"><jm-linea-tiempo [estado]="d.estado" [pasos]="d.pasos" [eventos]="d.eventos" /></div>
    } @else if (error()) {
      <h1 class="text-4xl font-bold">{{ i18n.t().track.titulo }}</h1>
      <p class="mt-4 text-muted">{{ i18n.t().track.noEncontrado }}</p>
    }
  `,
})
export class Track {
  readonly numero = input.required<string>();
  readonly t = input<string>('');
  protected readonly i18n = inject(I18nPortal);
  private readonly api = inject(ClienteApi);
  private readonly rt = inject(TiempoReal);
  protected readonly datos = signal<TrackPublico | null>(null);
  protected readonly error = signal(false);

  constructor() {
    effect(() => {
      this.i18n.idioma();
      this.cargar();
    });
    void this.rt.conectar(undefined, (c) => c.invoke('SeguirPublico', this.numero(), this.t() ?? ''), () => this.cargar());
  }

  private cargar(): void {
    this.api.track(this.numero(), this.t() ?? '', this.i18n.idioma()).subscribe({
      next: (d) => { this.datos.set(d); this.error.set(false); },
      error: () => this.error.set(true),
    });
  }
}
