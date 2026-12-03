import { DestroyRef, Injectable, inject } from '@angular/core';
import { HubConnection, HubConnectionBuilder, LogLevel } from '@microsoft/signalr';
import { API_BASE_URL } from './api';

export interface OrdenActualizada { id: number; numero: string; estado: string; }

/**
 * Conexión a /hubs/tracking. `seguir` devuelve una función para dejar de escuchar.
 * Reconecta solo; al reconectar vuelve a unirse a los grupos.
 */
@Injectable()
export class TiempoReal {
  private readonly base = inject(API_BASE_URL);
  private conexion?: HubConnection;
  private unirse: (() => Promise<unknown>)[] = [];

  constructor() {
    inject(DestroyRef).onDestroy(() => void this.conexion?.stop());
  }

  async conectar(token?: () => string | undefined, unirse?: (c: HubConnection) => Promise<unknown>, alActualizar?: (o: OrdenActualizada) => void): Promise<void> {
    const c = new HubConnectionBuilder()
      .withUrl(`${this.base}/hubs/tracking`, token ? { accessTokenFactory: () => token() ?? '' } : {})
      .withAutomaticReconnect()
      .configureLogging(LogLevel.Warning)
      .build();
    if (alActualizar) c.on('ordenActualizada', alActualizar);
    if (unirse) this.unirse.push(() => unirse(c));
    c.onreconnected(() => this.unirse.forEach((f) => void f()));
    this.conexion = c;
    try {
      await c.start();
      await Promise.all(this.unirse.map((f) => f()));
    } catch {
      // Sin tiempo real (p. ej. API caída): la página sigue funcionando con recarga manual.
    }
  }
}
