import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Logo de Jonny Motors. Cambia de variante con el tema solo por CSS (sin parpadeo en prerender):
 * oscuro → amarillo de marca (o blanco con variant="mono"), claro → negro.
 */
@Component({
  selector: 'jm-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-block' },
  template: `
    <img [src]="base + 'logo-black.png'" alt="Jonny Motors — Taller Multimarca" [style.height]="height()" class="block w-auto dark:hidden" />
    <img [src]="base + (variant() === 'mono' ? 'logo-white.png' : 'logo-yellow.png')" alt="Jonny Motors — Taller Multimarca" [style.height]="height()" class="hidden w-auto dark:block" />
  `,
})
export class Logo {
  protected readonly base = 'assets/brand/';
  readonly height = input('2.75rem');
  readonly variant = input<'brand' | 'mono'>('brand');
}
