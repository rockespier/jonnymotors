import { Route, UrlSegment } from '@angular/router';
import { esLang } from '@jm/i18n';
import { Shell } from './shell';

const esIdioma = (segs: UrlSegment[]) => esLang(segs[0]?.path);

export const appRoutes: Route[] = [
  { path: '', pathMatch: 'full', redirectTo: 'es' },
  {
    path: ':lang',
    component: Shell,
    canMatch: [(_r: Route, segs: UrlSegment[]) => esIdioma(segs)],
    children: [
      { path: '', loadComponent: () => import('./pages/home').then((m) => m.Home) },
      { path: 'servicios/:slug', loadComponent: () => import('./pages/service').then((m) => m.ServicePage) },
      { path: 'marcas/:slug', loadComponent: () => import('./pages/brand').then((m) => m.BrandPage) },
    ],
  },
  { path: '**', redirectTo: 'es' },
];
