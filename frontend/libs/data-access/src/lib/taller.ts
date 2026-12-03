import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from './api';

export type EstadoOT =
  | 'Recibido' | 'Diagnostico' | 'PresupuestoEnviado' | 'Aprobado' | 'EnReparacion'
  | 'PinturaHorno' | 'ControlCalidad' | 'Listo' | 'Entregado' | 'Cancelado';
export type EstadoPresupuesto = 'Borrador' | 'Enviado' | 'Aprobado' | 'AprobadoParcial' | 'Rechazado' | 'Reemplazado';
export type Moneda = 'PEN' | 'USD';
export type TipoDocumento = 'DNI' | 'RUC' | 'CE' | 'Pasaporte';

/** Columnas del tablero en orden (Cancelado no se muestra como columna). */
export const ESTADOS_OT: EstadoOT[] = ['Recibido', 'Diagnostico', 'PresupuestoEnviado', 'Aprobado', 'EnReparacion', 'PinturaHorno', 'ControlCalidad', 'Listo', 'Entregado'];

export interface PresupuestoItem {
  item: number; servicioId: number | null; descripcion: string; tipo: string; cantidad: number;
  precioUnitario: number; total: number; aprobado: boolean | null;
}
export interface PresupuestoAjuste { id: number; nombre: string; tipo: 'Descuento' | 'Impuesto'; aplicacion: 'Porcentaje' | 'Monto'; valor: number; monto: number; }
export interface Presupuesto {
  id: number; numero: string; version: number; estado: EstadoPresupuesto; moneda: Moneda; tipoCambio: number;
  observaciones: string | null; enviadoEn: string | null; respondidoEn: string | null; firmaNombre: string | null; esEditable: boolean;
  items: PresupuestoItem[]; ajustes: PresupuestoAjuste[];
  subtotal: number; totalDescuentos: number; baseImponible: number; totalImpuestos: number; total: number;
}
export interface EventoOT { id: number; estado: EstadoOT; nota: string | null; foto: string | null; visibleCliente: boolean; fecha: string; }

export interface ClienteResumen { id: number; tipoDocumento: TipoDocumento; nroDocumento: string; nombres: string; apellidos: string | null; email: string | null; telefono1: string | null; placas: string[]; }
export interface ClienteForm {
  tipoDocumento: TipoDocumento; nroDocumento: string; nombres: string; apellidos: string | null; direccion: string | null; distrito: string | null;
  email: string | null; telefono1: string | null; telefono2: string | null; fechaNacimiento: string | null; idiomaPreferido: string;
}
export interface OrdenCorta { id: number; numero: string; estado: EstadoOT; fechaIngreso: string; }
export interface VehiculoCliente {
  id: number; placa: string; marcaId: number; marca: string; modeloId: number | null; modelo: string | null;
  color: string | null; anio: number | null; vin: string | null; nroMotor: string | null; kilometraje: number | null; ordenes: OrdenCorta[];
}
export interface ClienteDetalle extends ClienteForm { id: number; puntosFidelizacion: number; vehiculos: VehiculoCliente[]; }
export interface VehiculoForm { placa: string; marcaId: number; modeloId: number | null; modeloNuevo: string | null; color: string | null; anio: number | null; vin: string | null; nroMotor: string | null; kilometraje: number | null; }
export interface MarcaModelos { id: number; nombre: string; modelos: { id: number; nombre: string }[]; }
export interface VehiculoBusqueda { id: number; placa: string; marca: string; modelo: string | null; kilometraje: number | null; clienteId: number; cliente: string; ordenActiva: string | null; }

export interface OrdenTablero {
  id: number; numero: string; estado: EstadoOT; fechaIngreso: string; fechaEstimadaEntrega: string | null; fechaEntrega: string | null;
  placa: string; marca: string; modelo: string | null; cliente: string; presupuesto: EstadoPresupuesto | null;
}
export interface OrdenDetalle {
  id: number; numero: string; estado: EstadoOT; fechaIngreso: string; fechaEstimadaEntrega: string | null; fechaEntrega: string | null;
  kilometrajeIngreso: number | null; notasRecepcion: string | null; informeTecnico: string | null; aseguradora: string | null; citaId: number | null;
  siguientesEstados: EstadoOT[]; trackingUrl: string;
  vehiculo: { id: number; placa: string; marca: string; modelo: string | null; color: string | null; anio: number | null };
  cliente: { id: number; nombre: string; email: string | null; telefono1: string | null };
  eventos: EventoOT[]; presupuestos: Presupuesto[];
}
export interface AjusteCatalogo { id: number; nombre: string; abreviatura: string; tipo: 'Descuento' | 'Impuesto'; aplicacion: 'Porcentaje' | 'Monto'; valor: number; activo: boolean; }

/** API del taller (F2): clientes, vehículos, órdenes, presupuestos. */
@Injectable({ providedIn: 'root' })
export class TallerApi {
  private readonly http = inject(HttpClient);
  readonly baseUrl = inject(API_BASE_URL);
  private readonly b = this.baseUrl + '/api/admin';

  clientes(q: string) { return this.http.get<ClienteResumen[]>(`${this.b}/clientes`, { params: { q } }); }
  cliente(id: number) { return this.http.get<ClienteDetalle>(`${this.b}/clientes/${id}`); }
  crearCliente(c: ClienteForm) { return this.http.post<{ id: number }>(`${this.b}/clientes`, c); }
  actualizarCliente(id: number, c: ClienteForm) { return this.http.put<void>(`${this.b}/clientes/${id}`, c); }

  marcas() { return this.http.get<MarcaModelos[]>(`${this.b}/marcas`); }
  crearMarca(nombre: string) { return this.http.post<{ id: number; nombre: string }>(`${this.b}/marcas`, { nombre }); }
  buscarVehiculos(placa: string) { return this.http.get<VehiculoBusqueda[]>(`${this.b}/vehiculos`, { params: { placa } }); }
  crearVehiculo(clienteId: number, v: VehiculoForm) { return this.http.post<{ id: number }>(`${this.b}/clientes/${clienteId}/vehiculos`, v); }
  actualizarVehiculo(id: number, v: VehiculoForm) { return this.http.put<void>(`${this.b}/vehiculos/${id}`, v); }

  ordenes(historial = false, q = '') { return this.http.get<OrdenTablero[]>(`${this.b}/ordenes`, { params: { historial, q } }); }
  orden(id: number) { return this.http.get<OrdenDetalle>(`${this.b}/ordenes/${id}`); }
  crearOrden(d: { vehiculoId: number; kilometraje: number | null; notasRecepcion: string | null; fechaEstimadaEntrega: string | null; aseguradora: string | null; citaId?: number | null }) {
    return this.http.post<{ id: number; numero: string }>(`${this.b}/ordenes`, d);
  }
  actualizarOrden(id: number, d: { kilometraje: number | null; notasRecepcion: string | null; informeTecnico: string | null; fechaEstimadaEntrega: string | null; aseguradora: string | null }) {
    return this.http.put<void>(`${this.b}/ordenes/${id}`, d);
  }
  cambiarEstado(id: number, estado: EstadoOT, nota: string | null, visibleCliente = true) {
    return this.http.post<{ estado: EstadoOT; siguientesEstados: EstadoOT[] }>(`${this.b}/ordenes/${id}/estado`, { estado, nota, visibleCliente });
  }
  registrarAvance(id: number, form: FormData) { return this.http.post<EventoOT>(`${this.b}/ordenes/${id}/eventos`, form); }

  crearPresupuesto(ordenId: number, moneda: Moneda) { return this.http.post<Presupuesto>(`${this.b}/ordenes/${ordenId}/presupuestos`, { moneda }); }
  agregarItem(id: number, d: { servicioId?: number | null; descripcion?: string | null; tipo: string; cantidad: number; precioUnitario?: number | null; moneda?: Moneda | null }) {
    return this.http.post<Presupuesto>(`${this.b}/presupuestos/${id}/items`, d);
  }
  quitarItem(id: number, item: number) { return this.http.delete<Presupuesto>(`${this.b}/presupuestos/${id}/items/${item}`); }
  agregarAjuste(id: number, descuentoImpuestoId: number) { return this.http.post<Presupuesto>(`${this.b}/presupuestos/${id}/ajustes`, { descuentoImpuestoId }); }
  quitarAjuste(id: number, ajusteId: number) { return this.http.delete<Presupuesto>(`${this.b}/presupuestos/${id}/ajustes/${ajusteId}`); }
  observaciones(id: number, observaciones: string | null) { return this.http.put<Presupuesto>(`${this.b}/presupuestos/${id}`, { observaciones }); }
  enviarPresupuesto(id: number) { return this.http.post<Presupuesto>(`${this.b}/presupuestos/${id}/enviar`, {}); }
  nuevaVersion(id: number) { return this.http.post<Presupuesto>(`${this.b}/presupuestos/${id}/version`, {}); }

  ajustes() { return this.http.get<AjusteCatalogo[]>(`${this.b}/ajustes`); }
  guardarAjuste(a: Omit<AjusteCatalogo, 'id'> & { id?: number }): Observable<unknown> {
    return a.id ? this.http.put<void>(`${this.b}/ajustes/${a.id}`, a) : this.http.post<{ id: number }>(`${this.b}/ajustes`, a);
  }
  tiposCambio() { return this.http.get<{ fecha: string; valor: number }[]>(`${this.b}/tipo-cambio`); }
  guardarTipoCambio(fecha: string, valor: number) { return this.http.post<void>(`${this.b}/tipo-cambio`, { fecha, valor }); }
}
