import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { EstadoOT, mediaUrl, API_BASE_URL } from '@jm/data-access';
import { I18nPortal } from '../i18n';

export interface EventoVista { estado: EstadoOT; nota: string | null; foto: string | null; fecha: string; }

/** Pasos del proceso + avances con fotos (más reciente primero). */
@Component({
  selector: 'jm-linea-tiempo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (estado() === 'Cancelado') {
      <p class="rounded-xl bg-red-500/10 p-4 font-bold text-red-600">{{ i18n.t().estados.Cancelado }}</p>
    } @else {
      <ol class="grid grid-cols-3 gap-2 sm:grid-cols-9" [attr.aria-label]="i18n.t().estados[estado()]">
        @for (p of pasos(); track p; let i = $index) {
          <li class="flex flex-col gap-2" [attr.aria-current]="i === actual() ? 'step' : null">
            <span class="h-1.5 rounded-full" [class]="i < actual() ? 'bg-accent' : i === actual() ? 'bg-accent animate-pulse' : 'bg-line'"></span>
            <span class="text-xs leading-tight" [class]="i === actual() ? 'font-bold text-fg' : i < actual() ? 'text-fg' : 'text-muted'">{{ i18n.t().estados[p] }}</span>
          </li>
        }
      </ol>
    }

    <ol class="mt-10 space-y-6 border-l-2 border-line pl-6">
      @for (e of eventosDesc(); track $index) {
        <li class="relative">
          <span class="absolute top-1.5 -left-[1.95rem] size-3.5 rounded-full border-2 border-bg bg-accent"></span>
          <p class="text-sm text-muted">{{ i18n.fechaHora(e.fecha) }} · {{ i18n.t().estados[e.estado] }}</p>
          @if (e.nota) { <p class="mt-1 text-lg">{{ e.nota }}</p> }
          @if (e.foto) {
            <a [href]="media(e.foto)" target="_blank" rel="noopener" class="mt-3 block overflow-hidden rounded-xl">
              <img [src]="media(e.foto)" [alt]="e.nota ?? i18n.t().estados[e.estado]" class="aspect-[4/3] w-full object-cover" loading="lazy" />
            </a>
          }
        </li>
      }
    </ol>
  `,
})
export class LineaTiempo {
  protected readonly i18n = inject(I18nPortal);
  private readonly base = inject(API_BASE_URL);
  readonly estado = input.required<EstadoOT>();
  readonly pasos = input.required<EstadoOT[]>();
  readonly eventos = input.required<EventoVista[]>();
  protected readonly actual = computed(() => this.pasos().indexOf(this.estado()));
  protected readonly eventosDesc = computed(() => [...this.eventos()].sort((a, b) => b.fecha.localeCompare(a.fecha)));
  protected media(u: string): string { return mediaUrl(this.base, u) ?? u; }
}
