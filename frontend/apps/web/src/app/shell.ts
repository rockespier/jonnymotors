import { environment } from '../environments/environment';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { I18n, Lang, esLang } from '@jm/i18n';
import { Logo, ThemeToggle } from '@jm/ui';
import { filter, map } from 'rxjs';
import credits from './credits.json';
import { useT } from './shared/t';
import { SERVICIOS, SITE, whatsappUrl } from './site.config';

@Component({
  selector: 'jm-shell',
  imports: [RouterOutlet, RouterLink, Logo, ThemeToggle],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a href="#contenido" class="fixed top-2 left-2 z-[60] -translate-y-24 rounded-full bg-accent px-5 py-3 font-display text-sm font-bold text-accent-fg uppercase focus:translate-y-0">{{ t().nav.saltar }}</a>

    <header class="fixed inset-x-0 top-0 z-50 border-b border-line/60 bg-bg/85 backdrop-blur-md">
      <div class="jm-container flex h-18 items-center justify-between gap-6">
        <a [routerLink]="i18n.path()" [attr.aria-label]="t().nav.inicio" class="shrink-0"><jm-logo height="2.4rem" /></a>

        <nav class="hidden items-center gap-8 lg:flex" aria-label="Principal">
          @for (l of links(); track l.id) {
            <a [routerLink]="i18n.path()" [fragment]="l.id" class="jm-link font-display text-sm font-bold tracking-[0.14em] text-muted uppercase hover:text-fg">{{ l.label }}</a>
          }
        </nav>

        <div class="flex items-center gap-2 sm:gap-3">
          <a [routerLink]="otroIdiomaUrl()" [attr.hreflang]="otroIdioma()" [attr.lang]="otroIdioma()" [attr.aria-label]="t().nav.idioma"
             class="grid size-11 place-items-center rounded-full border border-line font-display text-sm font-bold text-fg transition hover:border-fg">{{ t().nav.idiomaCorto }}</a>
          <a [href]="portal" class="hidden font-display text-sm font-bold tracking-[0.14em] uppercase transition hover:text-accent xl:inline">{{ t().nav.miAuto }}</a>
          <jm-theme-toggle class="[&_button]:size-11" [labelLight]="t().nav.modoClaro" [labelDark]="t().nav.modoOscuro" />
          <a [routerLink]="i18n.path()" fragment="cita" class="jm-btn-primary hidden sm:inline-flex">{{ t().nav.agendar }}</a>
          <button type="button" class="grid size-11 place-items-center rounded-full border border-line text-fg lg:hidden"
                  [attr.aria-expanded]="menu()" aria-controls="menu-movil" [attr.aria-label]="menu() ? t().nav.cerrar : t().nav.menu" (click)="menu.set(!menu())">
            <svg viewBox="0 0 24 24" class="size-5" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              @if (menu()) { <path d="M6 6l12 12M18 6L6 18" /> } @else { <path d="M4 7h16M4 12h16M4 17h16" /> }
            </svg>
          </button>
        </div>
      </div>

      @if (menu()) {
        <nav id="menu-movil" class="fixed inset-x-0 top-18 bottom-0 z-40 flex flex-col gap-2 overflow-y-auto bg-bg px-5 py-8 lg:hidden" aria-label="Menú">
          @for (l of links(); track l.id) {
            <a [routerLink]="i18n.path()" [fragment]="l.id" (click)="menu.set(false)"
               class="flex min-h-14 items-center border-b border-line font-display text-3xl font-bold uppercase">{{ l.label }}</a>
          }
          <a [href]="portal" class="flex min-h-14 items-center border-b border-line font-display text-3xl font-bold uppercase">{{ t().nav.miAuto }}</a>
          <a [routerLink]="i18n.path()" fragment="cita" (click)="menu.set(false)" class="jm-btn-primary mt-6 w-full">{{ t().nav.agendar }}</a>
          <a [href]="whatsapp()" target="_blank" rel="noopener" class="jm-btn-ghost w-full">{{ t().hero.whatsapp }}</a>
        </nav>
      }
    </header>

    <main id="contenido" class="pt-18">
      <router-outlet />
    </main>

    <footer id="contacto" class="scroll-mt-18 border-t border-line bg-surface">
      <div class="jm-container grid gap-12 py-16 sm:grid-cols-2 lg:grid-cols-5">
        <div class="md:col-span-1">
          <jm-logo height="3rem" />
        </div>
        <nav [attr.aria-label]="t().nav.servicios">
          <h2 class="jm-eyebrow mb-4">{{ t().nav.servicios }}</h2>
          <ul class="space-y-3">
            @for (s of servicios; track s.slug) {
              <li><a [routerLink]="i18n.path('servicios/' + s.slug)" class="jm-link">{{ tituloServicio(s.key) }}</a></li>
            }
          </ul>
        </nav>
        <div>
          <h2 class="jm-eyebrow mb-4">{{ t().footer.contacto }}</h2>
          <ul class="space-y-3">
            <li><a [href]="whatsapp()" target="_blank" rel="noopener" class="jm-link">WhatsApp</a></li>
            <li><a [href]="'mailto:' + site.email" class="jm-link">{{ site.email }}</a></li>
          </ul>
        </div>
        <div>
          <h2 class="jm-eyebrow mb-4">{{ t().footer.horario }}</h2>
          <dl class="space-y-3" data-assumed>
            <div><dt class="text-muted">{{ t().footer.semana }}</dt><dd>{{ site.horario.semana }}</dd></div>
            <div><dt class="text-muted">{{ t().footer.sabado }}</dt><dd>{{ site.horario.sabado }}</dd></div>
          </dl>
        </div>
        <div>
          <h2 class="jm-eyebrow mb-4">{{ t().footer.ubicacion }}</h2>
          <p>{{ site.ciudad }}, Perú</p>
        </div>
      </div>
      <div class="jm-container border-t border-line py-6 text-xs text-muted">
        <p>© {{ anio }} Jonny Motors. {{ t().footer.derechos }}</p>
        <p class="mt-2">{{ t().footer.creditos }}: {{ creditos }} — Wikimedia Commons.</p>
      </div>
    </footer>
  `,
})
export class Shell {
  protected readonly portal = environment.portalUrl;
  protected readonly i18n = inject(I18n);
  protected readonly t = useT();
  protected readonly site = SITE;
  protected readonly servicios = SERVICIOS;
  protected tituloServicio(key: string): string {
    return this.t().servicios.items.find((i) => i.key === key)?.titulo ?? '';
  }
  protected readonly anio = new Date().getFullYear();
  protected readonly menu = signal(false);
  protected readonly creditos = credits.map((c) => `${c.by} (${c.licence})`).join(', ');
  private readonly router = inject(Router);

  private readonly url = toSignal(
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd), map(() => this.router.url)),
    { initialValue: this.router.url },
  );

  protected readonly otroIdioma = computed<Lang>(() => (this.i18n.lang() === 'es' ? 'en' : 'es'));
  protected readonly otroIdiomaUrl = computed(() => {
    const path = this.url().split('#')[0].split('?')[0];
    return path.replace(/^\/(es|en)(?=\/|$)/, '/' + this.otroIdioma());
  });
  protected readonly whatsapp = computed(() => whatsappUrl(this.t().hero.whatsappTexto));
  protected readonly links = computed(() => [
    { id: 'servicios', label: this.t().nav.servicios },
    { id: 'proceso', label: this.t().nav.proceso },
    { id: 'marcas', label: this.t().nav.marcas },
    { id: 'cotizar', label: this.t().nav.cotizar },
    { id: 'contacto', label: this.t().nav.contacto },
  ]);

  constructor() {
    inject(ActivatedRoute).paramMap.pipe(takeUntilDestroyed()).subscribe((p) => {
      const lang = p.get('lang');
      this.i18n.set(esLang(lang) ? lang : 'es');
    });
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd), takeUntilDestroyed()).subscribe(() => this.menu.set(false));
  }
}
