/**
 * Datos del negocio. Los marcados "POR CONFIRMAR" son supuestos: el taller debe validarlos antes de publicar.
 */
export const SITE = {
  url: 'https://jonnymotors.pe', // POR CONFIRMAR: dominio canónico
  /** WhatsApp en formato internacional sin "+" (POR CONFIRMAR: número real). */
  whatsapp: '51000000000',
  email: 'contacto@jonnymotors.example', // POR CONFIRMAR
  ciudad: 'Lima',
  /** Video del hero (mp4, 1920x1080, sin audio, < 8 MB). null = se usa la foto. ESPACIO PARA EL VIDEO DEL CLIENTE. */
  heroVideo: null as string | null,
  /** Horario (POR CONFIRMAR): coincide con Taller:Horario de la API. */
  horario: { semana: '08:00 – 18:00', sabado: '08:00 – 13:00' },
};

export const whatsappUrl = (texto: string) => `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(texto)}`;

/** Fotos en public/assets/img (stand-ins de Wikimedia Commons hasta tener fotos propias del taller). */
const FOTOS = {
  hero: { id: 'f29171275', max: 1280, w: 1280, h: 853 },
  standardPorsche: { id: 'f119361183', max: 1280, w: 1280, h: 670 },
  standardBmw: { id: 'f61957384', max: 1280, w: 1280, h: 780 },
  standardAudi: { id: 'f66473335', max: 1280, w: 1280, h: 960 },
  pintura: { id: 'f195357696', max: 960, w: 960, h: 711 },
  mecanica: { id: 'f31162651', max: 1280, w: 1280, h: 962 },
  mantenimiento: { id: 'f165041091', max: 1280, w: 1280, h: 707 },
  diagnostico: { id: 'f69078593', max: 1280, w: 1280, h: 707 },
  estetica: { id: 'f73350153', max: 960, w: 960, h: 640 },
  antes: { id: 'f66575629-antes', max: 960, w: 960, h: 623 },
  despues: { id: 'f66575629', max: 960, w: 960, h: 623 },
  porsche: { id: 'f132411184', max: 1280, w: 1280, h: 653 },
  mercedes: { id: 'f131392436', max: 1280, w: 1280, h: 646 },
  bmw: { id: 'f192197536', max: 1280, w: 1280, h: 960 },
  audi: { id: 'f107063320', max: 1280, w: 1280, h: 670 },
  toyota: { id: 'f153367966', max: 1280, w: 1280, h: 962 },
  cita: { id: 'f127549551', max: 1280, w: 1280, h: 579 },
} as const;

export type FotoKey = keyof typeof FOTOS;
export interface Foto { src: string; srcset: string; w: number; h: number; }

export function foto(key: FotoKey): Foto {
  const f = FOTOS[key];
  const b = `assets/img/photo-${f.id}`;
  const top = f.max === 1280 ? `${b}.jpg 1280w` : `${b}-960.jpg 960w`;
  return {
    src: f.max === 1280 ? `${b}.jpg` : `${b}-960.jpg`,
    srcset: `${b}-500.jpg 500w, ${f.max === 1280 ? `${b}-960.jpg 960w, ` : ''}${top}`,
    w: f.w,
    h: f.h,
  };
}

export interface Marca { slug: string; nombre: string; foto: FotoKey; }

/** Marcas con página propia. POR CONFIRMAR con el taller qué marcas atiende. */
export const MARCAS: Marca[] = [
  { slug: 'porsche', nombre: 'Porsche', foto: 'porsche' },
  { slug: 'mercedes-benz', nombre: 'Mercedes-Benz', foto: 'mercedes' },
  { slug: 'bmw', nombre: 'BMW', foto: 'bmw' },
  { slug: 'audi', nombre: 'Audi', foto: 'audi' },
  { slug: 'toyota', nombre: 'Toyota', foto: 'toyota' },
];
export const OTRAS_MARCAS = ['Volkswagen', 'Volvo', 'Land Rover', 'Hyundai', 'Kia', 'Nissan', 'Mitsubishi', 'Subaru'];

/** Páginas de servicio (una por servicio, prerenderizadas para SEO). `key` = clave en i18n y en FOTOS; `cat` = categoría de la API. */
export interface ServicioPagina { slug: string; key: 'pintura' | 'mecanica' | 'mantenimiento' | 'diagnostico' | 'estetica'; cat: string; }
export const SERVICIOS: ServicioPagina[] = [
  { slug: 'planchado-pintura', key: 'pintura', cat: 'planchado-pintura' },
  { slug: 'mecanica', key: 'mecanica', cat: 'mecanica' },
  { slug: 'mantenimiento', key: 'mantenimiento', cat: 'mantenimiento' },
  { slug: 'diagnostico', key: 'diagnostico', cat: 'diagnostico' },
  { slug: 'pulido-encerado', key: 'estetica', cat: 'estetica' },
];
export const servicioSlug = (key: string) => SERVICIOS.find((s) => s.key === key)?.slug ?? '';
