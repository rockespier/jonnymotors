import { inject } from '@angular/core';
import { Route, Router } from '@angular/router';
import { ClienteSesion } from '@jm/data-access';

const conSesion = () => (inject(ClienteSesion).sesion ? true : inject(Router).parseUrl('/ingresar'));

export const appRoutes: Route[] = [
  { path: 'ingresar', loadComponent: () => import('./pages/ingresar').then((m) => m.Ingresar) },
  { path: 'track/:numero', loadComponent: () => import('./pages/track').then((m) => m.Track) },
  { path: '', canActivate: [conSesion], loadComponent: () => import('./pages/inicio').then((m) => m.Inicio) },
  { path: 'ordenes/:id', canActivate: [conSesion], loadComponent: () => import('./pages/orden').then((m) => m.Orden) },
  { path: '**', redirectTo: '' },
];
