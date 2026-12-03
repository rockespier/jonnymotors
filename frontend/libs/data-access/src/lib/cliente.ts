import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { API_BASE_URL } from './api';
import type { EstadoOT, EventoOT, Presupuesto } from './taller';

export interface ClienteYo { id: number; nombres: string; apellidos: string | null; email: string | null; telefono1: string | null; idiomaPreferido: string; puntosFidelizacion: number; }
export interface MiVehiculo {
  id: number; placa: string; marca: string; modelo: string | null; anio: number | null; color: string | null; kilometraje: number | null;
  ordenes: { id: number; numero: string; estado: EstadoOT; fechaIngreso: string; fechaEntrega: string | null }[];
}
export interface MiOrden {
  id: number; numero: string; estado: EstadoOT; tokenTracking: string; fechaIngreso: string; fechaEstimadaEntrega: string | null; fechaEntrega: string | null;
  kilometrajeIngreso: number | null; informeTecnico: string | null;
  vehiculo: { placa: string; marca: string; modelo: string | null; color: string | null };
  pasos: EstadoOT[]; eventos: EventoOT[]; presupuestos: Presupuesto[];
}
export interface TrackPublico {
  numero: string; estado: EstadoOT; fechaIngreso: string; fechaEstimadaEntrega: string | null; fechaEntrega: string | null;
  vehiculo: { placa: string; marca: string; modelo: string | null; color: string | null };
  pasos: EstadoOT[]; eventos: { estado: EstadoOT; nota: string | null; foto: string | null; fecha: string }[]; presupuestoPendiente: boolean;
}

/** API del portal de clientes. */
@Injectable({ providedIn: 'root' })
export class ClienteApi {
  private readonly http = inject(HttpClient);
  readonly baseUrl = inject(API_BASE_URL);
  private readonly b = this.baseUrl + '/api/cliente';

  yo() { return this.http.get<ClienteYo>(`${this.b}/yo`); }
  idioma(idioma: string) { return this.http.put<void>(`${this.b}/idioma`, null, { params: { idioma } }); }
  vehiculos() { return this.http.get<MiVehiculo[]>(`${this.b}/vehiculos`); }
  orden(id: number) { return this.http.get<MiOrden>(`${this.b}/ordenes/${id}`); }
  responder(presupuestoId: number, decisiones: Record<number, boolean>, firma: string) {
    return this.http.post<Presupuesto>(`${this.b}/presupuestos/${presupuestoId}/responder`, { decisiones, firma });
  }
  clavePush() { return this.http.get<{ publicKey: string | null }>(`${this.b}/push/clave`); }
  suscribirPush(sub: PushSubscriptionJSON) { return this.http.post<void>(`${this.b}/push/suscripciones`, sub); }

  track(numero: string, t: string, lang: string) {
    return this.http.get<TrackPublico>(`${this.baseUrl}/api/public/track/${encodeURIComponent(numero)}`, { params: { t, lang } });
  }
}
