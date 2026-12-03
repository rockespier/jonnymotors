import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AjusteCatalogo, TallerApi, erroresDeCampo } from '@jm/data-access';
import { fecha, hoyLima } from '../shared/formato';

type AjusteEdit = Omit<AjusteCatalogo, 'id'> & { id?: number };

@Component({
  selector: 'jm-configuracion',
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="text-5xl font-bold">Configuración</h1>
    <div class="mt-8 grid gap-8 xl:grid-cols-[1fr_24rem]">
      <section aria-labelledby="aj-h">
        <div class="flex items-center justify-between">
          <h2 id="aj-h" class="text-3xl font-bold">Descuentos e impuestos</h2>
          <button type="button" class="jm-btn-ghost" (click)="editar(null)">Nuevo</button>
        </div>
        <p class="mt-2 text-muted">Los impuestos activos se agregan solos a cada presupuesto nuevo. Los descuentos se aplican al subtotal; los impuestos, a la base ya descontada.</p>
        @if (edit(); as a) {
          <form class="mt-4 grid gap-4 rounded-2xl border border-accent bg-surface p-5 md:grid-cols-3" (ngSubmit)="guardar(a)">
            <div class="md:col-span-2"><label class="jm-label" for="a-no">Nombre</label><input id="a-no" name="no" class="jm-input" [(ngModel)]="a.nombre" /></div>
            <div><label class="jm-label" for="a-ab">Abreviatura</label><input id="a-ab" name="ab" class="jm-input uppercase" [(ngModel)]="a.abreviatura" /></div>
            <div><label class="jm-label" for="a-ti">Tipo</label><select id="a-ti" name="ti" class="jm-input" [(ngModel)]="a.tipo"><option value="Descuento">Descuento</option><option value="Impuesto">Impuesto</option></select></div>
            <div><label class="jm-label" for="a-ap">Se aplica como</label><select id="a-ap" name="ap" class="jm-input" [(ngModel)]="a.aplicacion"><option value="Porcentaje">Porcentaje</option><option value="Monto">Monto fijo</option></select></div>
            <div><label class="jm-label" for="a-va">Valor</label><input id="a-va" name="va" type="number" min="0" step="0.01" class="jm-input" [(ngModel)]="a.valor" /></div>
            <label class="flex min-h-11 items-center gap-3"><input type="checkbox" name="ac" class="size-5" [(ngModel)]="a.activo" /> Activo</label>
            @if (error()) { <p class="text-red-500 md:col-span-3" role="alert">{{ error() }}</p> }
            <div class="flex gap-3 md:col-span-3"><button type="submit" class="jm-btn-primary">Guardar</button><button type="button" class="jm-btn-ghost" (click)="edit.set(null)">Cancelar</button></div>
          </form>
        }
        <div class="mt-4 overflow-x-auto rounded-2xl border border-line">
          <table class="w-full text-left">
            <thead class="bg-surface-2 font-display text-xs tracking-[0.14em] text-muted uppercase"><tr><th class="p-4">Nombre</th><th class="p-4">Tipo</th><th class="p-4">Valor</th><th class="p-4">Activo</th><th class="p-4"><span class="sr-only">Acción</span></th></tr></thead>
            <tbody class="divide-y divide-line">
              @for (a of ajustes(); track a.id) {
                <tr class="bg-surface" [class.opacity-50]="!a.activo">
                  <td class="p-4"><span class="font-bold">{{ a.abreviatura }}</span> · {{ a.nombre }}</td><td class="p-4">{{ a.tipo }}</td>
                  <td class="p-4 tabular-nums">{{ a.aplicacion === 'Porcentaje' ? a.valor + ' %' : 'S/ ' + a.valor }}</td><td class="p-4">{{ a.activo ? 'Sí' : 'No' }}</td>
                  <td class="p-4 text-right"><button type="button" class="jm-link font-bold" (click)="editar(a)">Editar</button></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="tc-h">
        <h2 id="tc-h" class="text-3xl font-bold">Tipo de cambio</h2>
        <p class="mt-2 text-muted">Soles por 1 dólar. Cada presupuesto nuevo usa el más reciente.</p>
        <form class="mt-4 grid grid-cols-2 gap-3 rounded-2xl border border-line bg-surface p-5" (ngSubmit)="guardarTc()">
          <div><label class="jm-label" for="tc-f">Fecha</label><input id="tc-f" name="f" type="date" class="jm-input" [(ngModel)]="tcFecha" /></div>
          <div><label class="jm-label" for="tc-v">S/ por US$</label><input id="tc-v" name="v" type="number" min="0" step="0.0001" class="jm-input" [(ngModel)]="tcValor" /></div>
          <button type="submit" class="jm-btn-primary col-span-2" [disabled]="!tcValor">Guardar</button>
        </form>
        <ul class="mt-4 divide-y divide-line rounded-2xl border border-line">
          @for (t of tipos(); track t.fecha) { <li class="flex justify-between bg-surface p-3 tabular-nums"><span>{{ f(t.fecha + 'T12:00:00Z') }}</span><span class="font-bold">{{ t.valor }}</span></li> }
          @empty { <li class="p-3 text-muted">Sin registros: los presupuestos en dólares usarán 1.</li> }
        </ul>
      </section>
    </div>
  `,
})
export class Configuracion {
  private readonly api = inject(TallerApi);
  protected readonly f = fecha;
  protected readonly ajustes = signal<AjusteCatalogo[]>([]);
  protected readonly tipos = signal<{ fecha: string; valor: number }[]>([]);
  protected readonly edit = signal<AjusteEdit | null>(null);
  protected readonly error = signal<string | null>(null);
  protected tcFecha = hoyLima();
  protected tcValor: number | null = null;

  constructor() { this.cargar(); }

  private cargar(): void {
    this.api.ajustes().subscribe((a) => this.ajustes.set(a));
    this.api.tiposCambio().subscribe((t) => this.tipos.set(t));
  }

  protected editar(a: AjusteCatalogo | null): void {
    this.error.set(null);
    this.edit.set(a ? { ...a } : { nombre: '', abreviatura: '', tipo: 'Descuento', aplicacion: 'Porcentaje', valor: 0, activo: true });
  }

  protected guardar(a: AjusteEdit): void {
    this.api.guardarAjuste(a).subscribe({
      next: () => { this.edit.set(null); this.cargar(); },
      error: (e) => this.error.set(Object.values(erroresDeCampo(e))[0] ?? 'No se pudo guardar.'),
    });
  }

  protected guardarTc(): void {
    if (!this.tcValor) return;
    this.api.guardarTipoCambio(this.tcFecha, this.tcValor).subscribe(() => { this.tcValor = null; this.cargar(); });
  }
}
