import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';

/**
 * Comparador antes/después. Arrastre con puntero o teclado (input range nativo, accesible).
 * La imagen "después" va arriba recortada con clip-path.
 */
@Component({
  selector: 'jm-before-after',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <div class="relative aspect-[3/2] w-full touch-none overflow-hidden rounded-2xl bg-surface-2 select-none">
      <img [src]="antes()" [attr.srcset]="antesSrcset()" [sizes]="sizes()" [alt]="antesAlt()" width="960" height="640"
           loading="lazy" decoding="async" class="absolute inset-0 h-full w-full object-cover" />
      <img [src]="despues()" [attr.srcset]="despuesSrcset()" [sizes]="sizes()" [alt]="despuesAlt()" width="960" height="640"
           loading="lazy" decoding="async" class="absolute inset-0 h-full w-full object-cover"
           [style.clip-path]="'inset(0 0 0 ' + pos() + '%)'" />
      <span class="pointer-events-none absolute top-4 left-4 rounded-full bg-black/60 px-3 py-1 font-display text-xs font-bold tracking-[0.2em] text-white uppercase">{{ etiquetaAntes() }}</span>
      <span class="pointer-events-none absolute top-4 right-4 rounded-full bg-black/60 px-3 py-1 font-display text-xs font-bold tracking-[0.2em] text-white uppercase">{{ etiquetaDespues() }}</span>
      <div class="pointer-events-none absolute inset-y-0 w-0.5 bg-brand-yellow" [style.left.%]="pos()">
        <span class="absolute top-1/2 left-1/2 grid size-12 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-brand-yellow text-black shadow-lg">
          <svg viewBox="0 0 24 24" class="size-5" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 6l-6 6 6 6M15 6l6 6-6 6" /></svg>
        </span>
      </div>
      <input type="range" min="0" max="100" step="1" [value]="pos()" (input)="mover($event)" [attr.aria-label]="ariaLabel()"
             class="absolute inset-0 h-full w-full cursor-ew-resize opacity-0" />
    </div>
  `,
})
export class BeforeAfter {
  readonly antes = input.required<string>();
  readonly despues = input.required<string>();
  readonly antesSrcset = input<string | null>(null);
  readonly despuesSrcset = input<string | null>(null);
  readonly sizes = input('(max-width: 1023px) 100vw, 60vw');
  readonly antesAlt = input('');
  readonly despuesAlt = input('');
  readonly etiquetaAntes = input('Antes');
  readonly etiquetaDespues = input('Después');
  readonly ariaLabel = input('Comparar antes y después');
  protected readonly pos = signal(50);

  protected mover(e: Event): void {
    this.pos.set(Number((e.target as HTMLInputElement).value));
  }
}
