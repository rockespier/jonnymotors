import type { EstadoOT, EstadoPresupuesto, Moneda } from '@jm/data-access';

const ZONA = 'America/Lima';
const fFecha = new Intl.DateTimeFormat('es-PE', { timeZone: ZONA, day: 'numeric', month: 'short', year: 'numeric' });
const fFechaHora = new Intl.DateTimeFormat('es-PE', { timeZone: ZONA, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
const fNum = new Intl.NumberFormat('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const fecha = (iso: string | null | undefined) => (iso ? fFecha.format(new Date(iso)) : '—');
export const fechaHora = (iso: string | null | undefined) => (iso ? fFechaHora.format(new Date(iso)) : '—');
export const dinero = (v: number, m: Moneda) => `${m === 'USD' ? 'US$' : 'S/'} ${fNum.format(v)}`;
/** yyyy-mm-dd en Lima, para <input type="date">. */
export const hoyLima = () => new Intl.DateTimeFormat('en-CA', { timeZone: ZONA }).format(new Date());

export const ETIQUETA_OT: Record<EstadoOT, string> = {
  Recibido: 'Recibido', Diagnostico: 'Diagnóstico', PresupuestoEnviado: 'Presupuesto enviado', Aprobado: 'Aprobado',
  EnReparacion: 'En reparación', PinturaHorno: 'Pintura / horno', ControlCalidad: 'Control de calidad', Listo: 'Listo',
  Entregado: 'Entregado', Cancelado: 'Cancelado',
};
export const ETIQUETA_PRESUPUESTO: Record<EstadoPresupuesto, string> = {
  Borrador: 'Borrador', Enviado: 'Esperando aprobación', Aprobado: 'Aprobado', AprobadoParcial: 'Aprobado parcial',
  Rechazado: 'Rechazado', Reemplazado: 'Reemplazado',
};
/** Clases de la pastilla de estado del presupuesto. */
export const COLOR_PRESUPUESTO: Record<EstadoPresupuesto, string> = {
  Borrador: 'bg-surface-2 text-muted', Enviado: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
  Aprobado: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400', AprobadoParcial: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400',
  Rechazado: 'bg-red-500/15 text-red-600 dark:text-red-400', Reemplazado: 'bg-surface-2 text-muted',
};
