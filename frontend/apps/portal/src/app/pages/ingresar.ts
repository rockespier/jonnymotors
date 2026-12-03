import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ClienteSesion } from '@jm/data-access';
import { I18nPortal } from '../i18n';

@Component({
  selector: 'jm-ingresar',
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t().login;
    <section class="mx-auto max-w-md pt-6">
      @if (paso() === 'email') {
        <h1 class="text-5xl leading-[0.95] font-bold">{{ t.titulo }}</h1>
        <p class="mt-4 text-muted">{{ t.texto }}</p>
        <form class="mt-8 space-y-4" (ngSubmit)="pedir()" novalidate>
          <div>
            <label class="jm-label" for="email">{{ t.email }}</label>
            <input id="email" name="email" type="email" class="jm-input" autocomplete="email" inputmode="email" [(ngModel)]="email" />
          </div>
          @if (error()) { <p class="text-red-500" role="alert">{{ error() }}</p> }
          <button type="submit" class="jm-btn-primary w-full" [disabled]="cargando()">{{ cargando() ? t.enviando : t.enviar }}</button>
        </form>
        <p class="mt-8 text-sm text-muted">{{ t.ayuda }}</p>
      } @else {
        <h1 class="text-5xl leading-[0.95] font-bold">{{ t.codigoTitulo }}</h1>
        <p class="mt-4 text-muted">{{ t.codigoTexto(email) }}</p>
        <form class="mt-8 space-y-4" (ngSubmit)="verificar()" novalidate>
          <div>
            <label class="jm-label" for="codigo">{{ t.codigo }}</label>
            <input id="codigo" name="codigo" class="jm-input text-center font-display text-3xl tracking-[0.5em]" inputmode="numeric"
              autocomplete="one-time-code" maxlength="6" [(ngModel)]="codigo" />
          </div>
          @if (error()) { <p class="text-red-500" role="alert">{{ error() }}</p> }
          <button type="submit" class="jm-btn-primary w-full" [disabled]="cargando() || codigo.length !== 6">{{ t.ingresar }}</button>
        </form>
        <div class="mt-6 flex flex-wrap gap-x-6 gap-y-2">
          <button type="button" class="jm-link inline-flex min-h-11 items-center font-bold" (click)="paso.set('email'); error.set(null)">{{ t.otroCorreo }}</button>
          <button type="button" class="jm-link inline-flex min-h-11 items-center font-bold" (click)="pedir()">{{ t.reenviar }}</button>
        </div>
      }
    </section>
  `,
})
export class Ingresar {
  protected readonly i18n = inject(I18nPortal);
  private readonly sesion = inject(ClienteSesion);
  private readonly router = inject(Router);
  protected readonly paso = signal<'email' | 'codigo'>('email');
  protected readonly cargando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected email = '';
  protected codigo = '';

  protected pedir(): void {
    const t = this.i18n.t().login;
    if (!/^\S+@\S+\.\S+$/.test(this.email.trim())) return this.error.set(t.errorEmail);
    this.cargando.set(true);
    this.error.set(null);
    this.sesion.pedirCodigo(this.email.trim(), this.i18n.idioma()).subscribe({
      next: () => { this.cargando.set(false); this.codigo = ''; this.paso.set('codigo'); },
      error: (e) => { this.cargando.set(false); this.error.set(e?.status === 400 ? t.errorEmail : t.errorRed); },
    });
  }

  protected verificar(): void {
    const t = this.i18n.t().login;
    this.cargando.set(true);
    this.error.set(null);
    this.sesion.verificar(this.email.trim(), this.codigo.trim()).subscribe({
      next: () => this.router.navigateByUrl('/'),
      error: (e) => { this.cargando.set(false); this.error.set(e?.status === 401 ? t.errorCodigo : t.errorRed); },
    });
  }
}
