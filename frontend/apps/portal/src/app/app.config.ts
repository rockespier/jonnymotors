import { ApplicationConfig, isDevMode, provideBrowserGlobalErrorListeners } from '@angular/core';
import { HttpErrorResponse, HttpInterceptorFn, provideHttpClient, withInterceptors } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { API_BASE_URL, ClienteSesion, authInterceptor } from '@jm/data-access';
import { catchError, throwError } from 'rxjs';
import { environment } from '../environments/environment';
import { appRoutes } from './app.routes';

/** Sesión vencida → volver a ingresar. */
const sesionInterceptor: HttpInterceptorFn = (req, next) => {
  const sesion = inject(ClienteSesion);
  const router = inject(Router);
  return next(req).pipe(
    catchError((e: HttpErrorResponse) => {
      if (e.status === 401 && /\/api\/cliente\/(?!auth\/)/.test(req.url)) {
        sesion.logout();
        router.navigateByUrl('/ingresar');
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
