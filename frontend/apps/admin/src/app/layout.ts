import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { SwPush } from '@angular/service-worker';
import { AdminApi, AuthStore } from '@jm/data-access';
import { Logo, ThemeToggle } from '@jm/ui';

@Component({
  selector: 'jm-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Logo, ThemeToggle],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="sticky top-0 z-40 border-b border-line bg-bg/90 backdrop-blur">
      <div class="mx-auto flex min-h-16 w-full max-w-[1800px] flex-wrap items-center gap-x-6 gap-y-2 px-5 py-2 md:px-8">
        <jm-logo height="2rem" />
        <nav class="flex flex-wrap gap-1" aria-label="Administración">
          @for (l of links; track l.ruta) {
            <a [routerLink]="l.ruta" routerLinkActive="!bg-accent !text-accent-fg"
               class="inline-flex min-h-11 items-center rounded-full px-4 font-display text-sm font-bold tracking-[0.12em] text-muted uppercase hover:text-fg">{{ l.texto }}</a>
          }
        </nav>
        <div class="ml-auto flex items-center gap-2">
          @if (push.isEnabled) {
            <button type="button" class="jm-btn-ghost !px-4 !py-2" (click)="activarAvisos()" [disabled]="avisos() === 'activos'">
              {{ avisos() === 'activos' ? 'Avisos activos' : 'Activar avisos' }}
            </button>
          }
          <span class="hidden text-sm text-muted md:inline">{{ nombre }}</span>
          <jm-theme-toggle />
          <button type="button" class="jm-btn-ghost !px-4 !py-2" (click)="salir()">Salir</button>
        </div>
      </div>
      @if (avisos() === 'error') { <p class="mx-auto max-w-[1800px] px-5 pb-2 text-sm text-red-500 md:px-8" role="alert">No se pudieron activar los avisos. Revisa los permisos del navegador.</p> }
    </header>
    <main class="mx-auto w-full max-w-[1800px] px-5 py-10 md:px-8"><router-outlet /></main>
  `,
})
export class Layout {
  protected readonly push = inject(SwPush);
  private readonly api = inject(AdminApi);
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  protected readonly nombre = this.auth.sesion?.nombre ?? '';
  protected readonly avisos = signal<'no' | 'activos' | 'error'>('no');
  protected readonly links = [
    { ruta: '/ordenes', texto: 'Órdenes' },
    { ruta: '/citas', texto: 'Citas' },
    { ruta: '/clientes', texto: 'Clientes' },
    { ruta: '/servicios', texto: 'Servicios' },
    { ruta: '/testimonios', texto: 'Testimonios' },
    { ruta: '/casos', texto: 'Antes y después' },
    { ruta: '/configuracion', texto: 'Configuración' },
  ];

  constructor() {
    if (this.push.isEnabled) this.push.subscription.subscribe((s) => s && this.avisos.set('activos'));
  }

  /** Suscribe este navegador a Web Push para recibir avisos de nuevas citas. */
  protected activarAvisos(): void {
    this.api.clavePush().subscribe({
      next: async ({ publicKey }) => {
        if (!publicKey) return this.avisos.set('error');
        try {
          const sub = await this.push.requestSubscription({ serverPublicKey: publicKey });
          this.api.suscribirPush(sub.toJSON()).subscribe({ next: () => this.avisos.set('activos'), error: () => this.avisos.set('error') });
        } catch {
          this.avisos.set('error');
        }
      },
      error: () => this.avisos.set('error'),
    });
  }

  protected salir(): void {
    this.auth.logout();
    this.router.navigateByUrl('/login');
  }
}
