import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ClienteResumen, TallerApi } from '@jm/data-access';
import { Subject, debounceTime, startWith, switchMap } from 'rxjs';

@Component({
  selector: 'jm-clientes',
  imports: [RouterLink, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-wrap items-end justify-between gap-4">
      <h1 class="text-5xl font-bold">Clientes</h1>
      <div class="flex flex-wrap gap-2">
        <label for="q-cli" class="sr-only">Buscar cliente</label>
        <input id="q-cli" class="jm-input !w-80" placeholder="Nombre, documento, correo, teléfono o placa" [ngModel]="q()" (ngModelChange)="buscar($event)" />
        <a routerLink="/clientes/nuevo" class="jm-btn-primary">Nuevo cliente</a>
      </div>
    </div>
    <div class="mt-8 overflow-x-auto rounded-2xl border border-line">
      <table class="w-full min-w-[760px] text-left">
        <thead class="bg-surface-2 font-display text-xs tracking-[0.14em] text-muted uppercase">
          <tr><th class="p-4">Cliente</th><th class="p-4">Documento</th><th class="p-4">Contacto</th><th class="p-4">Vehículos</th></tr>
        </thead>
        <tbody class="divide-y divide-line">
          @for (c of lista(); track c.id) {
            <tr class="bg-surface">
              <td class="p-4"><a [routerLink]="['/clientes', c.id]" class="jm-link font-bold">{{ c.nombres }} {{ c.apellidos }}</a></td>
              <td class="p-4">{{ c.tipoDocumento }} {{ c.nroDocumento }}</td>
              <td class="p-4 text-sm">{{ c.telefono1 }}<br /><span class="text-muted">{{ c.email }}</span></td>
              <td class="p-4 font-display font-bold">{{ c.placas.join(' · ') }}</td>
            </tr>
          } @empty { <tr><td colspan="4" class="p-6 text-muted">{{ q() ? 'Sin resultados.' : 'Aún no hay clientes.' }}</td></tr> }
        </tbody>
      </table>
    </div>
  `,
})
export class Clientes {
  private readonly api = inject(TallerApi);
  protected readonly q = signal('');
  protected readonly lista = signal<ClienteResumen[]>([]);
  private readonly busqueda = new Subject<string>();

  constructor() {
    this.busqueda.pipe(startWith(''), debounceTime(250), switchMap((q) => this.api.clientes(q))).subscribe((l) => this.lista.set(l));
  }

  protected buscar(q: string): void {
    this.q.set(q);
    this.busqueda.next(q);
  }
}
