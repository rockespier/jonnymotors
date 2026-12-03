import { ChangeDetectionStrategy, Component, effect, inject } from '@angular/core';
import { I18n } from '@jm/i18n';
import { Booking } from '../sections/booking';
import { Brands } from '../sections/brands';
import { Hero } from '../sections/hero';
import { Process } from '../sections/process';
import { Quote } from '../sections/quote';
import { Restoration } from '../sections/restoration';
import { Services } from '../sections/services';
import { Standard } from '../sections/standard';
import { Trust } from '../sections/trust';
import { Seo, autoRepairJsonLd } from '../shared/seo';
import { useT } from '../shared/t';

@Component({
  selector: 'jm-home',
  imports: [Hero, Standard, Services, Restoration, Process, Brands, Trust, Quote, Booking],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <jm-hero />
    <jm-standard />
    <jm-services />
    <jm-restoration />
    <jm-process />
    <jm-brands />
    <jm-trust />
    <jm-quote />
    <jm-booking />
  `,
})
export class Home {
  constructor() {
    const seo = inject(Seo);
    const i18n = inject(I18n);
    const t = useT();
    effect(() => {
      const m = t().meta;
      seo.set({ title: m.homeTitle, description: m.homeDesc, lang: i18n.lang(), path: '', jsonLd: autoRepairJsonLd(i18n.lang(), m.homeDesc) });
    });
  }
}
