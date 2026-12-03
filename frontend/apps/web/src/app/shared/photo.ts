import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { FotoKey, foto } from '../site.config';

/** Foto responsive con dimensiones (sin saltos de layout). Rellena su contenedor con object-cover. */
@Component({
  selector: 'jm-photo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <img [src]="f().src" [attr.srcset]="f().srcset" [sizes]="sizes()" [width]="f().w" [height]="f().h" [alt]="alt()"
         [attr.loading]="eager() ? 'eager' : 'lazy'" [attr.fetchpriority]="eager() ? 'high' : null" decoding="async"
         data-source="stand-in" class="h-full w-full object-cover" [style.object-position]="position()" />
  `,
})
export class Photo {
  readonly key = input.required<FotoKey>();
  readonly alt = input.required<string>();
  readonly sizes = input('(max-width: 767px) 100vw, 50vw');
  readonly eager = input(false);
  readonly position = input('center');
  protected readonly f = computed(() => foto(this.key()));
}
