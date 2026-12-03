import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Photo } from '../shared/photo';
import { useT } from '../shared/t';

@Component({
  selector: 'jm-standard',
  imports: [Photo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section id="estandar" class="jm-section" aria-labelledby="standard-title">
      <div class="jm-container">
        <div class="grid gap-8 lg:grid-cols-12 lg:items-end">
          <div class="lg:col-span-7">
            <p class="jm-eyebrow">{{ t().standard.eyebrow }}</p>
            <h2 id="standard-title" class="mt-4 text-5xl leading-[0.92] font-bold md:text-7xl">{{ t().standard.title }}</h2>
          </div>
          <p class="text-lg text-muted lg:col-span-5">{{ t().standard.text }}</p>
        </div>
        <div class="mt-14 grid gap-4 md:grid-cols-3">
          @for (k of fotos; track k; let i = $index) {
            <div class="jm-zoom aspect-[4/3] rounded-2xl bg-surface-2">
              <jm-photo [key]="k" [alt]="t().standard.alts[i]" sizes="(max-width: 767px) 100vw, 33vw" [position]="posiciones[i]" class="h-full" />
            </div>
          }
        </div>
      </div>
    </section>
  `,
})
export class Standard {
  protected readonly t = useT();
  protected readonly fotos = ['standardPorsche', 'standardBmw', 'standardAudi'] as const;
  protected readonly posiciones = ['center 60%', 'center 65%', 'center 55%'];
}
