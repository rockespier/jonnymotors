import { RenderMode, ServerRoute } from '@angular/ssr';
import { LANGS } from '@jm/i18n';
import { MARCAS, SERVICIOS } from './site.config';

/** Todo el sitio se prerenderiza a HTML estático (IIS sin Node). */
export const serverRoutes: ServerRoute[] = [
  { path: '', renderMode: RenderMode.Prerender },
  { path: ':lang', renderMode: RenderMode.Prerender, getPrerenderParams: async () => LANGS.map((lang) => ({ lang })) },
  {
    path: ':lang/marcas/:slug',
    renderMode: RenderMode.Prerender,
    getPrerenderParams: async () => LANGS.flatMap((lang) => MARCAS.map((m) => ({ lang, slug: m.slug }))),
  },
  {
    path: ':lang/servicios/:slug',
    renderMode: RenderMode.Prerender,
    getPrerenderParams: async () => LANGS.flatMap((lang) => SERVICIOS.map((s) => ({ lang, slug: s.slug }))),
  },
  { path: '**', renderMode: RenderMode.Client },
];
