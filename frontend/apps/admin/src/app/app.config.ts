import { ApplicationConfig, isDevMode, provideBrowserGlobalErrorListeners } from '@angular/core';
import { HttpErrorResponse, HttpInterceptorFn, provideHttpClient, withInterceptors } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { API_BASE_URL, AuthStore, authInterceptor } from '@jm/data-access';
import { environment } from '../environments/environment';
import { appRoutes } from './app.routes';

/** Sesión vencida o sin permisos → volver al login. */
const sesionInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthStore);
  const router = inject(Router);
  return next(req).pipe(
    catchError((e: HttpErrorResponse) => {
      if ((e.status === 401 || e.status === 403) && req.url.includes('/api/admin/')) {
        auth.logout();
        router.navigateByUrl('/login');
      }
      return throwError(() => e);
    }),
  );
};

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(withInterceptors([authInterceptor, sesionInterceptor])),
    provideRouter(appRoutes, withComponentInputBinding()),
    { provide: API_BASE_URL, useValue: environment.apiUrl },
    provideServiceWorker('ngsw-worker.js', { enabled: !isDevMode(), registrationStrategy: 'registerWhenStable:30000' }),
  ],
};
