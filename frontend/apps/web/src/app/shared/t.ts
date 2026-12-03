import { dictionary } from '@jm/i18n';
import { en } from '../i18n/en';
import { es } from '../i18n/es';

/** Diccionario del idioma activo (signal). Uso: protected readonly t = useT(); → t().hero.title */
export const useT = () => dictionary({ es, en });
