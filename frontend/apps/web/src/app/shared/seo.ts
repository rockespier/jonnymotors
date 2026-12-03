import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { LANGS, Lang } from '@jm/i18n';
import { SITE } from '../site.config';

/** Title, description, canonical, hreflang, Open Graph y JSON-LD por página (se prerenderizan). */
@Injectable({ providedIn: 'root' })
export class Seo {
  private readonly doc = inject(DOCUMENT);
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);

  set(o: { title: string; description: string; lang: Lang; path: string; image?: string; jsonLd?: object }): void {
    const url = `${SITE.url}/${o.lang}${o.path ? '/' + o.path : ''}`;
    const image = `${SITE.url}/${o.image ?? 'assets/img/photo-f29171275.jpg'}`;
    this.title.setTitle(o.title);
    this.meta.updateTag({ name: 'description', content: o.description });
    this.meta.updateTag({ property: 'og:title', content: o.title });
    this.meta.updateTag({ property: 'og:description', content: o.description });
    this.meta.updateTag({ property: 'og:url', content: url });
    this.meta.updateTag({ property: 'og:image', content: image });
    this.meta.updateTag({ property: 'og:type', content: 'website' });
    this.meta.updateTag({ property: 'og:locale', content: o.lang === 'en' ? 'en_US' : 'es_PE' });
    this.meta.updateTag({ name: 'twitter:card', content: 'summary_large_image' });

    this.link('canonical', url);
    for (const l of LANGS) this.link('alternate', `${SITE.url}/${l}${o.path ? '/' + o.path : ''}`, l);
    this.link('alternate', `${SITE.url}/es${o.path ? '/' + o.path : ''}`, 'x-default');

    const id = 'jm-jsonld';
    this.doc.getElementById(id)?.remove();
    if (o.jsonLd) {
      const s = this.doc.createElement('script');
      s.id = id;
      s.type = 'application/ld+json';
      s.text = JSON.stringify(o.jsonLd);
      this.doc.head.appendChild(s);
    }
  }

  private link(rel: string, href: string, hreflang?: string): void {
    const sel = hreflang ? `link[rel="${rel}"][hreflang="${hreflang}"]` : `link[rel="${rel}"]:not([hreflang])`;
    let el = this.doc.head.querySelector<HTMLLinkElement>(sel);
    if (!el) {
      el = this.doc.createElement('link');
      el.rel = rel;
      if (hreflang) el.hreflang = hreflang;
      this.doc.head.appendChild(el);
    }
    el.href = href;
  }
}

export function autoRepairJsonLd(lang: Lang, description: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'AutoRepair',
    name: 'Jonny Motors',
    description,
    url: `${SITE.url}/${lang}`,
    image: `${SITE.url}/assets/img/photo-f29171275.jpg`,
    logo: `${SITE.url}/assets/brand/logo-black.png`,
    address: { '@type': 'PostalAddress', addressLocality: SITE.ciudad, addressCountry: 'PE' },
    openingHoursSpecification: [
      { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], opens: '08:00', closes: '18:00' },
      { '@type': 'OpeningHoursSpecification', dayOfWeek: 'Saturday', opens: '08:00', closes: '13:00' },
    ],
    areaServed: 'Lima',
  };
}
