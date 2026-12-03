import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthStore } from '@jm/data-access';
import { Logo } from '@jm/ui';

@Component({
  selector: 'jm-login',
  imports: [ReactiveFormsModule, Logo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="grid min-h-svh place-items-center px-5">
      <form class="w-full max-w-sm space-y-6" [formGroup]="form" (ngSubmit)="entrar()" novalidate>
        <jm-logo height="3.5rem" />
        <h1 class="text-4xl font-bold">Administración</h1>
        <div>
          <label for="email" class="jm-label">Correo</label>
          <input id="email" type="email" class="jm-input" formControlName="email" autocomplete="username" />
        </div>
        <div>
          <label for="password" class="jm-label">Contraseña</label>
          <input id="password" type="password" class="jm-input" formControlName="password" autocomplete="current-password" />
        </div>
        @if (error()) { <p class="text-sm text-red-500" role="alert">{{ error() }}</p> }
        <button type="submit" class="jm-btn-primary w-full" [disabled]="cargando()">{{ cargando() ? 'Ingresando…' : 'Ingresar' }}</button>
      </form>
    </main>
  `,
})
export class Login {
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  protected readonly cargando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly form = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });

  protected entrar(): void {
    if (this.form.invalid) return this.error.set('Ingresa tu correo y contraseña.');
    this.cargando.set(true);
    this.error.set(null);
    const { email, password } = this.form.getRawValue();
    this.auth.login(email, password).subscribe({
      next: () => this.router.navigateByUrl('/ordenes'),
      error: (e) => {
        this.cargando.set(false);
        this.error.set(e?.status === 423 ? 'Cuenta bloqueada temporalmente. Intenta en unos minutos.' : e?.status === 429 ? 'Demasiados intentos. Espera un minuto.' : 'Correo o contraseña incorrectos.');
      },
    });
  }
}
