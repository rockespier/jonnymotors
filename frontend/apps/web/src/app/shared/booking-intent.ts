import { Injectable, signal } from '@angular/core';

/** Servicio elegido en otra sección (servicios, cotizador) para precargar el formulario de cita. */
@Injectable({ providedIn: 'root' })
export class BookingIntent {
  readonly categoria = signal<string | null>(null);
  readonly servicioId = signal<number | null>(null);
  readonly inspeccion = signal<boolean | null>(null);
}
