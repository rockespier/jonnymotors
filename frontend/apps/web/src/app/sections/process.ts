import { ChangeDetectionStrategy, Component } from '@angular/core';
import { useT } from '../shared/t';

@Component({
  selector: 'jm-process',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section id="proceso" class="jm-section bg-surface" aria-labelledby="proceso-title">
      <div class="jm-container">
        <p class="jm-eyebrow">{{ t().proceso.eyebrow }}</p>
        <h2 id="proceso-title" class="mt-4 max-w-3xl text-5xl leading-[0.92] font-bold md:text-7xl">{{ t().proceso.title }}</h2>
        <ol class="mt-16 grid gap-10 md:grid-cols-5 md:gap-6">
          @for (p of t().proceso.pasos; track p.t; let i = $index) {
            <li class="relative border-t-2 border-line pt-6 md:pt-8">
              <span class="absolute -top-[2px] left-0 h-[2px] w-12 bg-accent" aria-hidden="true"></span>
              <span class="block font-display text-7xl leading-none font-bold text-accent tabular-nums md:text-8xl" aria-hidden="true">0{{ i + 1 }}</span>
              <h3 class="mt-6 text-2xl font-bold">{{ p.t }}</h3>
              <p class="mt-3 text-muted">{{ p.d }}</p>
            </li>
          }
        </ol>
      </div>
    </section>
  `,
})
export class Process {
  protected readonly t = useT();
}
