import { ChangeDetectionStrategy, Component, effect, inject } from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { ClienteSesion } from '@jm/data-access';
import { Logo, ThemeToggle } from '@jm/ui';
import { I18nPortal } from './i18n';

@Component({
  imports: [RouterOutlet, RouterLink, Logo, ThemeToggle],
  selector: 'jm-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="sticky top-0 z-40 border-b border-line bg-bg/90 backdrop-blur">
      <div class="mx-auto flex h-16 max-w-3xl items-center justify-between gap-3 px-5">
        <a routerLink="/" class="flex items-center gap-3" [attr.aria-label]="i18n.t().app">
          <jm-logo height="2.25rem" />
          <span class="hidden font-display text-sm tracking-[0.2em] text-muted uppercase sm:inline">{{ i18n.t().app }}</span>
        </a>
        <div class="flex items-center gap-2">
          <button type="button" class="inline-flex size-11 items-center justify-center rounded-full border border-line font-display text-sm font-bold"
            [attr.aria-label]="i18n.t().otroIdioma" (click)="i18n.alternar()">{{ i18n.t().otroIdiomaCorto }}</button>
          <jm-theme-toggle />
          @if (sesion.sesion) {
            <button type="button" class="jm-btn-ghost !px-4 !py-2" (click)="salir()">{{ i18n.t().salir }}</button>
          }
        </div>
      </div>
    </header>
    <main class="mx-auto max-w-3xl px-5 py-10"><router-outlet /></main>
  `,
})
export class App {
  protected readonly i18n = inject(I18nPortal);
  protected readonly sesion = inject(ClienteSesion);
  private readonly router = inject(Router);

  constructor() {
    const title = inject(Title);
    effect(() => {
      document.documentElement.lang = this.i18n.idioma();
      title.setTitle(`Jonny Motors — ${this.i18n.t().app}`);
    });
  }

  protected salir(): void {
    this.sesion.logout();
    this.router.navigateByUrl('/ingresar');
  }
}
