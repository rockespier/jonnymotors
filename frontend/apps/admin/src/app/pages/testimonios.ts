import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AdminApi, Testimonio, mediaUrl } from '@jm/data-access';

@Component({
  selector: 'jm-testimonios',
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 class="text-5xl font-bold">Testimonios</h1>
        <p class="mt-2 text-muted">Solo comentarios reales de clientes, con su permiso. Se muestran los publicados.</p>
      </div>
      <button type="button" class="jm-btn-primary" (click)="nuevo()">Nuevo testimonio</button>
    </div>

    @if (editando()) {
      <form class="mt-8 grid gap-5 rounded-2xl border border-line bg-surface p-6 md:grid-cols-2" [formGroup]="form" (ngSubmit)="guardar()" novalidate>
        <div><label class="jm-label" for="t-autor">Cliente</label><input id="t-autor" class="jm-input" formControlName="autor" /></div>
        <div><label class="jm-label" for="t-veh">Vehículo</label><input id="t-veh" class="jm-input" formControlName="vehiculo" placeholder="BMW X3 2019" /></div>
        <div><label class="jm-label" for="t-es">Texto (ES)</label><textarea id="t-es" rows="4" class="jm-input" formControlName="textoEs"></textarea></div>
        <div><label class="jm-label" for="t-en">Texto (EN, opcional)</label><textarea id="t-en" rows="4" class="jm-input" formControlName="textoEn"></textarea></div>
        <div><label class="jm-label" for="t-cal">Calificación</label>
          <select id="t-cal" class="jm-input" formControlName="calificacion">@for (n of [5, 4, 3, 2, 1]; track n) { <option [ngValue]="n">{{ n }} / 5</option> }</select></div>
        <div><label class="jm-label" for="t-foto">Foto (opcional)</label><input id="t-foto" type="file" accept="image/jpeg,image/png,image/webp" class="jm-input" (change)="subirFoto($event)" />
          @if (form.controls.fotoUrl.value; as f) { <img [src]="url(f)" alt="" class="mt-2 size-16 rounded-full object-cover" /> }</div>
        <div><label class="jm-label" for="t-ord">Orden</label><input id="t-ord" type="number" class="jm-input" formControlName="orden" /></div>
        <label class="flex min-h-11 items-center gap-3 self-end"><input type="checkbox" class="size-5" formControlName="publicado" /> Publicado</label>
        @if (error()) { <p class="text-red-500 md:col-span-2" role="alert">{{ error() }}</p> }
        <div class="flex gap-3 md:col-span-2">
          <button type="submit" class="jm-btn-primary">Guardar</button>
          <button type="button" class="jm-btn-ghost" (click)="editando.set(null)">Cancelar</button>
        </div>
      </form>
    }

    <ul class="mt-8 grid gap-4 md:grid-cols-2">
      @for (t of lista(); track t.id) {
        <li class="rounded-2xl border border-line bg-surface p-6" [class.opacity-60]="!t.publicado">
          <p class="text-sm text-muted">{{ t.publicado ? 'Publicado' : 'Borrador' }} · {{ t.calificacion }}/5</p>
          <p class="mt-2">“{{ t.textoEs }}”</p>
          <p class="mt-3 font-bold">{{ t.autor }} <span class="font-normal text-muted">{{ t.vehiculo }}</span></p>
          <div class="mt-4 flex gap-4">
            <button type="button" class="jm-link font-bold" (click)="editar(t)">Editar</button>
            <button type="button" class="jm-link font-bold text-red-500" (click)="borrar(t)">Eliminar</button>
          </div>
        </li>
      } @empty {
        <li class="text-muted">Aún no hay testimonios. La sección no aparece en el sitio hasta publicar al menos uno.</li>
      }
    </ul>
  `,
})
export class Testimonios {
  private readonly api = inject(AdminApi);
  protected readonly lista = signal<Testimonio[]>([]);
  protected readonly editando = signal<Testimonio | 'nuevo' | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly form = inject(FormBuilder).nonNullable.group({
    autor: ['', Validators.required], vehiculo: [''], textoEs: ['', Validators.required], textoEn: [''],
    calificacion: [5], fotoUrl: [null as string | null], publicado: [false], orden: [0],
  });

  constructor() { this.cargar(); }

  private cargar(): void { this.api.testimonios().subscribe((t) => this.lista.set(t)); }
  protected url(u: string): string { return mediaUrl(this.api.baseUrl, u) ?? u; }
  protected nuevo(): void { this.form.reset(); this.error.set(null); this.editando.set('nuevo'); }
  protected editar(t: Testimonio): void {
    this.form.reset({ ...t, vehiculo: t.vehiculo ?? '', textoEn: t.textoEn ?? '' });
    this.error.set(null);
    this.editando.set(t);
  }

  protected subirFoto(e: Event): void {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (!f) return;
    this.api.subirImagen(f).subscribe({
      next: (r) => this.form.controls.fotoUrl.setValue(r.url),
      error: () => this.error.set('La foto no es válida (jpg, png o webp, máx. 8 MB).'),
    });
  }

  protected guardar(): void {
    if (this.form.invalid) return this.error.set('Completa el cliente y el texto.');
    const e = this.editando();
    const v = this.form.getRawValue();
    this.api.guardarTestimonio({ ...v, vehiculo: v.vehiculo || null, textoEn: v.textoEn || null, id: e && e !== 'nuevo' ? e.id : undefined })
      .subscribe({ next: () => { this.editando.set(null); this.cargar(); }, error: () => this.error.set('No se pudo guardar.') });
  }

  protected borrar(t: Testimonio): void {
    this.api.borrarTestimonio(t.id).subscribe(() => this.cargar());
  }
}
