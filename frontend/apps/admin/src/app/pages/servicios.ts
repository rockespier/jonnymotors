import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AdminApi, Categoria, Servicio, erroresDeCampo } from '@jm/data-access';

@Component({
  selector: 'jm-servicios',
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 class="text-5xl font-bold">Servicios</h1>
        <p class="mt-2 text-muted">Los marcados como "online" aparecen en el cotizador y en las citas del sitio.</p>
      </div>
      <button type="button" class="jm-btn-primary" (click)="nuevo()">Nuevo servicio</button>
    </div>

    @if (editando()) {
      <form class="mt-8 grid gap-5 rounded-2xl border border-line bg-surface p-6 md:grid-cols-4" [formGroup]="form" (ngSubmit)="guardar()" novalidate>
        <div class="md:col-span-2"><label class="jm-label" for="s-nes">Nombre (ES)</label><input id="s-nes" class="jm-input" formControlName="nombreEs" /></div>
        <div class="md:col-span-2"><label class="jm-label" for="s-nen">Nombre (EN)</label><input id="s-nen" class="jm-input" formControlName="nombreEn" /></div>
        <div class="md:col-span-2"><label class="jm-label" for="s-des">Descripción (ES)</label><textarea id="s-des" rows="2" class="jm-input" formControlName="descripcionEs"></textarea></div>
        <div class="md:col-span-2"><label class="jm-label" for="s-den">Descripción (EN)</label><textarea id="s-den" rows="2" class="jm-input" formControlName="descripcionEn"></textarea></div>
        <div><label class="jm-label" for="s-cat">Categoría</label>
          <select id="s-cat" class="jm-input" formControlName="categoriaId">
            <option [ngValue]="null">Sin categoría</option>
            @for (c of categorias(); track c.id) { <option [ngValue]="c.id">{{ c.nombreEs }}</option> }
          </select>
        </div>
        <div><label class="jm-label" for="s-cod">Código</label><input id="s-cod" class="jm-input" formControlName="codigo" /></div>
        <div><label class="jm-label" for="s-pre">Precio desde</label><input id="s-pre" type="number" min="0" step="10" class="jm-input" formControlName="precio" /></div>
        <div><label class="jm-label" for="s-has">Precio hasta</label><input id="s-has" type="number" min="0" step="10" class="jm-input" formControlName="precioHasta" />
          @if (errores()['precioHasta']) { <p class="mt-1 text-sm text-red-500">{{ errores()['precioHasta'] }}</p> }</div>
        <div><label class="jm-label" for="s-mon">Moneda</label><select id="s-mon" class="jm-input" formControlName="moneda"><option value="PEN">PEN</option><option value="USD">USD</option></select></div>
        <div><label class="jm-label" for="s-dur">Duración (min)</label><input id="s-dur" type="number" min="0" step="15" class="jm-input" formControlName="duracionMinutos" /></div>
        <div><label class="jm-label" for="s-paq">Parte del paquete</label>
          <select id="s-paq" class="jm-input" formControlName="paqueteId">
            <option [ngValue]="null">— Ninguno —</option>
            @for (p of paquetesPosibles(); track p.id) { <option [ngValue]="p.id">{{ p.nombreEs }}</option> }
          </select></div>
        <div><label class="jm-label" for="s-ord">Orden</label><input id="s-ord" type="number" class="jm-input" formControlName="orden" /></div>
        <div class="flex flex-col justify-end gap-2">
          <label class="flex min-h-11 items-center gap-3"><input type="checkbox" class="size-5" formControlName="reservableOnline" /> Online</label>
          <label class="flex min-h-11 items-center gap-3"><input type="checkbox" class="size-5" formControlName="activo" /> Activo</label>
        </div>
        @if (errores()['general']) { <p class="text-red-500 md:col-span-4" role="alert">{{ errores()['general'] }}</p> }
        <div class="flex gap-3 md:col-span-4">
          <button type="submit" class="jm-btn-primary">Guardar</button>
          <button type="button" class="jm-btn-ghost" (click)="editando.set(null)">Cancelar</button>
        </div>
      </form>
    }

    <div class="mt-8 overflow-x-auto rounded-2xl border border-line">
      <table class="w-full min-w-[720px] text-left">
        <thead class="bg-surface-2 font-display text-xs tracking-[0.14em] text-muted uppercase">
          <tr><th class="p-4">Servicio</th><th class="p-4">Rango</th><th class="p-4">Online</th><th class="p-4">Activo</th><th class="p-4"><span class="sr-only">Acciones</span></th></tr>
        </thead>
        <tbody class="divide-y divide-line">
          @for (s of servicios(); track s.id) {
            <tr class="bg-surface" [class.opacity-50]="!s.activo">
              <td class="p-4"><span class="font-bold">{{ s.nombreEs }}</span><br /><span class="text-sm text-muted">{{ s.nombreEn }}@if (s.paqueteId) { · en paquete: {{ nombrePaquete(s.paqueteId) }} }</span></td>
              <td class="p-4 tabular-nums">{{ s.moneda }} {{ s.precio }}@if (s.precioHasta) { – {{ s.precioHasta }} }</td>
              <td class="p-4">{{ s.reservableOnline ? 'Sí' : 'No' }}</td>
              <td class="p-4">{{ s.activo ? 'Sí' : 'No' }}</td>
              <td class="p-4 text-right"><button type="button" class="jm-link font-bold" (click)="editar(s)">Editar</button></td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export class Servicios {
  private readonly api = inject(AdminApi);
  protected readonly servicios = signal<Servicio[]>([]);
  protected readonly categorias = signal<Categoria[]>([]);
  protected readonly editando = signal<Servicio | 'nuevo' | null>(null);
  protected readonly errores = signal<Record<string, string>>({});
  protected readonly form = inject(FormBuilder).nonNullable.group({
    codigo: [''], nombreEs: ['', Validators.required], nombreEn: ['', Validators.required],
    descripcionEs: [''], descripcionEn: [''], tipo: ['Servicio' as Servicio['tipo']], categoriaId: [null as number | null],
    precio: [0, [Validators.required, Validators.min(0)]], precioHasta: [null as number | null], moneda: ['PEN' as Servicio['moneda']],
    reservableOnline: [true], duracionMinutos: [60 as number | null], orden: [0], activo: [true], paqueteId: [null as number | null],
  });

  constructor() {
    this.cargar();
    this.api.categorias().subscribe((c) => this.categorias.set(c));
  }

  private cargar(): void { this.api.servicios().subscribe((s) => this.servicios.set(s)); }

  /** Un paquete agrupa servicios: al presupuestarlo se agregan sus componentes. */
  protected paquetesPosibles(): Servicio[] {
    const e = this.editando();
    const id = e && e !== 'nuevo' ? e.id : -1;
    return this.servicios().filter((s) => !s.paqueteId && s.id !== id);
  }

  protected nombrePaquete(id: number): string { return this.servicios().find((s) => s.id === id)?.nombreEs ?? ''; }

  protected nuevo(): void { this.form.reset(); this.errores.set({}); this.editando.set('nuevo'); }

  protected editar(s: Servicio): void {
    this.form.reset({ ...s, codigo: s.codigo ?? '', descripcionEs: s.descripcionEs ?? '', descripcionEn: s.descripcionEn ?? '' });
    this.errores.set({});
    this.editando.set(s);
  }

  protected guardar(): void {
    if (this.form.invalid) return this.errores.set({ general: 'Completa los nombres y el precio.' });
    const e = this.editando();
    const v = this.form.getRawValue();
    this.api.guardarServicio({ ...v, codigo: v.codigo || null, descripcionEs: v.descripcionEs || null, descripcionEn: v.descripcionEn || null, id: e && e !== 'nuevo' ? e.id : undefined })
      .subscribe({
        next: () => { this.editando.set(null); this.cargar(); },
        error: (err) => this.errores.set({ general: 'No se pudo guardar.', ...erroresDeCampo(err) }),
      });
  }
}
