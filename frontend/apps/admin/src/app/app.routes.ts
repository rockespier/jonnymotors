import { inject } from '@angular/core';
import { Route, Router } from '@angular/router';
import { AuthStore } from '@jm/data-access';
import { Layout } from './layout';

const autenticado = () => (inject(AuthStore).sesion ? true : inject(Router).parseUrl('/login'));

export const appRoutes: Route[] = [
  { path: 'login', loadComponent: () => import('./pages/login').then((m) => m.Login), title: 'Ingresar · Jonny Motors' },
  {
    path: '',
    component: Layout,
    canActivate: [autenticado],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'ordenes' },
      { path: 'ordenes', loadComponent: () => import('./pages/ordenes').then((m) => m.Ordenes), title: 'Órdenes · Jonny Motors' },
      { path: 'ordenes/:id', loadComponent: () => import('./pages/orden').then((m) => m.OrdenPage), title: 'Orden · Jonny Motors' },
      { path: 'clientes', loadComponent: () => import('./pages/clientes').then((m) => m.Clientes), title: 'Clientes · Jonny Motors' },
      { path: 'clientes/:id', loadComponent: () => import('./pages/cliente').then((m) => m.ClientePage), title: 'Cliente · Jonny Motors' },
      { path: 'configuracion', loadComponent: () => import('./pages/configuracion').then((m) => m.Configuracion), title: 'Configuración · Jonny Motors' },
      { path: 'citas', loadComponent: () => import('./pages/citas').then((m) => m.Citas), title: 'Citas · Jonny Motors' },
      { path: 'servicios', loadComponent: () => import('./pages/servicios').then((m) => m.Servicios), title: 'Servicios · Jonny Motors' },
      { path: 'testimonios', loadComponent: () => import('./pages/testimonios').then((m) => m.Testimonios), title: 'Testimonios · Jonny Motors' },
      { path: 'casos', loadComponent: () => import('./pages/casos').then((m) => m.Casos), title: 'Antes y después · Jonny Motors' },
    ],
  },
  { path: '**', redirectTo: '' },
];
