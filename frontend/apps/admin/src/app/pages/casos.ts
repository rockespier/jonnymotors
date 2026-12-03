import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { AdminApi, Caso, mediaUrl } from '@jm/data-access';

@Component({
  selector: 'jm-casos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="text-5xl font-bold">Antes y después</h1>
    <p class="mt-2 text-muted">El sitio muestra el primer caso publicado (según el orden). Usa fotos del mismo auto, con el mismo encuadre.</p>

    <form class="mt-8 grid gap-5 rounded-2xl border border-line bg-surface p-6 md:grid-cols-2" (submit)="crear($event)" novalidate>
      <div><label class="jm-label" for="c-tes">Título (ES)</label><input id="c-tes" name="tituloEs" class="jm-input" required /></div>
      <div><label class="jm-label" for="c-ten">Título (EN)</label><input id="c-ten" name="tituloEn" class="jm-input" /></div>
      <div><label class="jm-label" for="c-mm">Marca y modelo</label><input id="c-mm" name="marcaModelo" class="jm-input" /></div>
      <div><label class="jm-label" for="c-ord">Orden</label><input id="c-ord" name="orden" type="number" value="0" class="jm-input" /></div>
      <div><label class="jm-label" for="c-antes">Foto antes</label><input id="c-antes" name="antes" type="file" accept="image/jpeg,image/png,image/webp" class="jm-input" required /></div>
      <div><label class="jm-label" for="c-desp">Foto después</label><input id="c-desp" name="despues" type="file" accept="image/jpeg,image/png,image/webp" class="jm-input" required /></div>
      <label class="flex min-h-11 items-center gap-3"><input type="checkbox" name="publicado" value="true" class="size-5" /> Publicar</label>
      @if (error()) { <p class="text-red-500 md:col-span-2" role="alert">{{ error() }}</p> }
      <div class="md:col-span-2"><button type="submit" class="jm-btn-primary" [disabled]="subiendo()">{{ subiendo() ? 'Subiendo…' : 'Agregar caso' }}</button></div>
    </form>

    <ul class="mt-8 grid gap-4 md:grid-cols-2">
      @for (c of lista(); track c.id) {
        <li class="rounded-2xl border border-line bg-surface p-4">
          <div class="grid grid-cols-2 gap-2">
            <img [src]="url(c.imagenAntes)" alt="Antes" class="aspect-[3/2] w-full rounded-lg object-cover" loading="lazy" />
            <img [src]="url(c.imagenDespues)" alt="Después" class="aspect-[3/2] w-full rounded-lg object-cover" loading="lazy" />
          </div>
          <p class="mt-3 font-bold">{{ c.tituloEs }} <span class="font-normal text-muted">{{ c.marcaModelo }}</span></p>
          <div class="mt-3 flex flex-wrap gap-4">
            <button type="button" class="jm-link font-bold" (click)="alternar(c)">{{ c.publicado ? 'Despublicar' : 'Publicar' }}</button>
            <button type="button" class="jm-link font-bold text-red-500" (click)="borrar(c)">Eliminar</button>
          </div>
        </li>
      } @empty {
        <li class="text-muted">Sin casos. Mientras tanto el sitio muestra fotos de referencia.</li>
      }
    </ul>
  `,
})
export class Casos {
  private readonly api = inject(AdminApi);
  protected readonly lista = signal<Caso[]>([]);
  protected readonly subiendo = signal(false);
  protected readonly error = signal<string | null>(null);

  constructor() { this.cargar(); }

  private cargar(): void { this.api.casos().subscribe((c) => this.lista.set(c)); }
  protected url(u: string): string { return mediaUrl(this.api.baseUrl, u) ?? u; }

  protected crear(e: Event): void {
    e.preventDefault();
    const formEl = e.target as HTMLFormElement;
    const data = new FormData(formEl);
    if (!data.get('tituloEs') || !(data.get('antes') as File)?.size || !(data.get('despues') as File)?.size) {
      this.error.set('Completa el título y las dos fotos.');
      return;
    }
    this.subiendo.set(true);
    this.error.set(null);
    this.api.crearCaso(data).subscribe({
      next: () => { this.subiendo.set(false); formEl.reset(); this.cargar(); },
      error: (err) => { this.subiendo.set(false); this.error.set(err?.error?.errors?.imagenes?.[0] ?? 'No se pudo subir el caso.'); },
    });
  }

  protected alternar(c: Caso): void {
    this.api.actualizarCaso({ ...c, publicado: !c.publicado }).subscribe(() => this.cargar());
  }

  protected borrar(c: Caso): void {
    this.api.borrarCaso(c.id).subscribe(() => this.cargar());
  }
}
