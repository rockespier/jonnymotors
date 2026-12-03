import { Injectable, computed, signal } from '@angular/core';
import type { EstadoOT, EstadoPresupuesto } from '@jm/data-access';

export type Idioma = 'es' | 'en';

const es = {
  app: 'Mi taller', salir: 'Salir', otroIdioma: 'English', otroIdiomaCorto: 'EN',
  login: {
    titulo: 'Sigue tu auto en el taller', texto: 'Ingresa con el correo que registraste en Jonny Motors. Te enviaremos un código de 6 dígitos.',
    email: 'Correo', enviar: 'Enviarme el código', enviando: 'Enviando…',
    codigoTitulo: 'Revisa tu correo', codigoTexto: (e: string) => `Si ${e} está registrado, te llegó un código. Vence en 10 minutos.`,
    codigo: 'Código', ingresar: 'Ingresar', otroCorreo: 'Usar otro correo', reenviar: 'Reenviar código',
    errorEmail: 'Escribe un correo válido.', errorCodigo: 'Código incorrecto o vencido.', errorRed: 'No pudimos conectar. Intenta de nuevo.',
    ayuda: '¿No tienes correo registrado? Pídelo en recepción o sigue tu auto con el enlace que te enviamos.',
  },
  inicio: {
    hola: (n: string) => `Hola, ${n}`, autos: 'Tus autos', sinAutos: 'Aún no tienes autos registrados. Lo hacemos en tu primera visita.',
    enTaller: 'En el taller', historial: 'Historial', verOrden: 'Ver seguimiento', km: 'km',
    avisos: 'Recibir avisos en este teléfono', avisosOk: 'Avisos activados', avisosError: 'No se pudieron activar. Revisa los permisos del navegador.',
  },
  orden: {
    volver: '← Mis autos', ingreso: 'Ingresó', entregaEstimada: 'Entrega estimada', entregado: 'Entregado', avances: 'Avances', informe: 'Informe técnico',
    enVivo: 'Se actualiza en vivo', presupuesto: 'Presupuesto', pendiente: 'Revisa y aprueba los trabajos',
    pendienteTexto: 'Desmarca lo que no quieras hacer ahora. Solo trabajamos lo que apruebes.',
    aprobar: 'Aprobar', rechazar: 'No por ahora', firma: 'Tu nombre completo (firma)', confirmar: 'Confirmar respuesta', enviandoResp: 'Enviando…',
    errorFirma: 'Escribe tu nombre para firmar.', totalAprobado: 'Total de lo aprobado', subtotal: 'Subtotal', total: 'Total',
    respondido: (n: string, f: string) => `Respondido por ${n} el ${f}`, item: 'Trabajo', cantidad: 'Cant.', importe: 'Importe',
    aprobado: 'Aprobado', rechazado: 'No aprobado', observaciones: 'Observaciones del taller',
  },
  track: {
    titulo: 'Seguimiento de tu auto', noEncontrado: 'No encontramos esa orden. Revisa el enlace que te enviamos.',
    pendiente: 'Tienes un presupuesto por aprobar.', ingresarAprobar: 'Ingresa para revisarlo',
  },
  estados: {
    Recibido: 'Recibido', Diagnostico: 'Diagnóstico', PresupuestoEnviado: 'Presupuesto', Aprobado: 'Aprobado', EnReparacion: 'En reparación',
    PinturaHorno: 'Pintura en horno', ControlCalidad: 'Control de calidad', Listo: 'Listo para recoger', Entregado: 'Entregado', Cancelado: 'Cancelado',
  } satisfies Record<EstadoOT, string>,
  presupuestos: {
    Borrador: 'Borrador', Enviado: 'Por aprobar', Aprobado: 'Aprobado', AprobadoParcial: 'Aprobado en parte', Rechazado: 'No aprobado', Reemplazado: 'Reemplazado',
  } satisfies Record<EstadoPresupuesto, string>,
};

export type Dict = typeof es;

const en: Dict = {
  app: 'My garage', salir: 'Sign out', otroIdioma: 'Español', otroIdiomaCorto: 'ES',
  login: {
    titulo: 'Track your car at the shop', texto: 'Sign in with the email you registered at Jonny Motors. We will send you a 6-digit code.',
    email: 'Email', enviar: 'Send me the code', enviando: 'Sending…',
    codigoTitulo: 'Check your email', codigoTexto: (e: string) => `If ${e} is registered, a code is on its way. It expires in 10 minutes.`,
    codigo: 'Code', ingresar: 'Sign in', otroCorreo: 'Use another email', reenviar: 'Resend code',
    errorEmail: 'Enter a valid email.', errorCodigo: 'Wrong or expired code.', errorRed: 'We could not connect. Try again.',
    ayuda: 'No email on file? Ask at the front desk, or track your car with the link we sent you.',
  },
  inicio: {
    hola: (n: string) => `Hi, ${n}`, autos: 'Your cars', sinAutos: 'No cars registered yet. We add them on your first visit.',
    enTaller: 'At the shop', historial: 'History', verOrden: 'Track', km: 'km',
    avisos: 'Get alerts on this phone', avisosOk: 'Alerts on', avisosError: 'Could not turn alerts on. Check your browser permissions.',
  },
  orden: {
    volver: '← My cars', ingreso: 'Checked in', entregaEstimada: 'Estimated delivery', entregado: 'Delivered', avances: 'Updates', informe: 'Technical report',
    enVivo: 'Live updates', presupuesto: 'Estimate', pendiente: 'Review and approve the work',
    pendienteTexto: 'Untick anything you don’t want done now. We only do what you approve.',
    aprobar: 'Approve', rechazar: 'Not now', firma: 'Your full name (signature)', confirmar: 'Confirm answer', enviandoResp: 'Sending…',
    errorFirma: 'Type your name to sign.', totalAprobado: 'Total approved', subtotal: 'Subtotal', total: 'Total',
    respondido: (n: string, f: string) => `Answered by ${n} on ${f}`, item: 'Work', cantidad: 'Qty', importe: 'Amount',
    aprobado: 'Approved', rechazado: 'Not approved', observaciones: 'Notes from the shop',
  },
  track: {
    titulo: 'Your car’s status', noEncontrado: 'We couldn’t find that order. Check the link we sent you.',
    pendiente: 'You have an estimate to approve.', ingresarAprobar: 'Sign in to review it',
  },
  estados: {
    Recibido: 'Checked in', Diagnostico: 'Diagnosis', PresupuestoEnviado: 'Estimate', Aprobado: 'Approved', EnReparacion: 'In repair',
    PinturaHorno: 'Paint booth', ControlCalidad: 'Quality check', Listo: 'Ready for pickup', Entregado: 'Delivered', Cancelado: 'Cancelled',
  },
  presupuestos: {
    Borrador: 'Draft', Enviado: 'To approve', Aprobado: 'Approved', AprobadoParcial: 'Partly approved', Rechazado: 'Not approved', Reemplazado: 'Replaced',
  },
};

const KEY = 'jm-portal-lang';

@Injectable({ providedIn: 'root' })
export class I18nPortal {
  readonly idioma = signal<Idioma>(this.inicial());
  readonly t = computed(() => (this.idioma() === 'en' ? en : es));

  private inicial(): Idioma {
    try {
      const g = localStorage.getItem(KEY);
      if (g === 'es' || g === 'en') return g;
      return navigator.language?.startsWith('en') ? 'en' : 'es';
    } catch {
      return 'es';
    }
  }

  alternar(): void {
    const l: Idioma = this.idioma() === 'es' ? 'en' : 'es';
    this.idioma.set(l);
    try { localStorage.setItem(KEY, l); } catch { /* sin almacenamiento */ }
    document.documentElement.lang = l;
  }

  private readonly zona = 'America/Lima';
  fecha(iso: string | null | undefined): string {
    return iso ? new Intl.DateTimeFormat(this.idioma() === 'en' ? 'en-US' : 'es-PE', { timeZone: this.zona, day: 'numeric', month: 'long' }).format(new Date(iso)) : '—';
  }
  fechaHora(iso: string): string {
    return new Intl.DateTimeFormat(this.idioma() === 'en' ? 'en-US' : 'es-PE', { timeZone: this.zona, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
  }
  dinero(v: number, moneda: string): string {
    return `${moneda === 'USD' ? 'US$' : 'S/'} ${new Intl.NumberFormat(this.idioma() === 'en' ? 'en-US' : 'es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v)}`;
  }
}
