import { HttpClient, HttpInterceptorFn, HttpParams } from '@angular/common/http';
import { InjectionToken, Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

/** URL base de la API (sin barra final), p. ej. https://api.jonnymotors.pe */
export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL');

export interface ServicioPublico {
  id: number;
  nombre: string;
  descripcion: string | null;
  categoria: string | null;
  precio: number;
  precioHasta: number | null;
  moneda: string;
  duracionMinutos: number | null;
}
export interface Slot { inicio: string; libres: number; }
export interface Cotizacion { desde: number; hasta: number; moneda: string; }
export interface TestimonioPublico { autor: string; vehiculo: string | null; texto: string; calificacion: number; fotoUrl: string | null; }
export interface CasoPublico { id: number; titulo: string; marcaModelo: string | null; imagenAntes: string; imagenDespues: string; }
export interface SolicitudCita {
  fechaHora: string;
  nombre: string;
  telefono: string;
  email?: string | null;
  placa?: string | null;
  marcaModelo?: string | null;
  servicioId?: number | null;
  comentario?: string | null;
  idioma: string;
  esInspeccion: boolean;
}
export type Segmento = 'compacto' | 'sedan-suv' | 'premium-4x4';

/** Problem details de ASP.NET: errores por campo. */
export interface ProblemaValidacion { title?: string; errors?: Record<string, string[]>; }

@Injectable({ providedIn: 'root' })
export class PublicApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL) + '/api/public';

  servicios(lang: string): Observable<ServicioPublico[]> {
    return this.http.get<ServicioPublico[]>(`${this.base}/servicios`, { params: { lang } });
  }
  disponibilidad(fecha: string): Observable<Slot[]> {
    return this.http.get<Slot[]>(`${this.base}/disponibilidad`, { params: { fecha } });
  }
  cotizacion(servicioId: number, segmento: Segmento): Observable<Cotizacion> {
    return this.http.get<Cotizacion>(`${this.base}/cotizacion`, { params: new HttpParams({ fromObject: { servicioId, segmento } }) });
  }
  testimonios(lang: string): Observable<TestimonioPublico[]> {
    return this.http.get<TestimonioPublico[]>(`${this.base}/testimonios`, { params: { lang } });
  }
  casos(lang: string): Observable<CasoPublico[]> {
    return this.http.get<CasoPublico[]>(`${this.base}/casos`, { params: { lang } });
  }
  crearCita(req: SolicitudCita): Observable<{ id: number; estado: string }> {
    return this.http.post<{ id: number; estado: string }>(`${this.base}/citas`, req);
  }
}

/** Resuelve URLs de /media servidas por la API. */
export function mediaUrl(base: string, url: string | null | undefined): string | null {
  if (!url) return null;
  return url.startsWith('/media/') ? base + url : url;
}

/** Pasa los errores de validación del servidor a un mapa campo → mensaje (claves en camelCase). */
export function erroresDeCampo(err: unknown): Record<string, string> {
  const p = (err as { error?: ProblemaValidacion })?.error;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(p?.errors ?? {})) out[k.charAt(0).toLowerCase() + k.slice(1)] = v[0];
  return out;
}

// ---------------- Admin ----------------

const TOKEN_KEY = 'jm-admin-token';

export interface Sesion { token: string; expira: string; nombre: string; email: string; roles: string[]; }

@Injectable({ providedIn: 'root' })
export class AuthStore {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);

  get sesion(): Sesion | null {
    try {
      const s = JSON.parse(localStorage.getItem(TOKEN_KEY) ?? 'null') as Sesion | null;
      return s && new Date(s.expira) > new Date() ? s : null;
    } catch {
      return null;
    }
  }

  login(email: string, password: string): Observable<Sesion> {
    return new Observable<Sesion>((sub) =>
      this.http.post<Sesion>(`${this.base}/api/auth/login`, { email, password }).subscribe({
        next: (s) => {
          localStorage.setItem(TOKEN_KEY, JSON.stringify(s));
          sub.next(s);
          sub.complete();
        },
        error: (e) => sub.error(e),
      }),
    );
  }

  logout(): void {
    localStorage.removeItem(TOKEN_KEY);
  }
}

const CLIENTE_KEY = 'jm-cliente-token';

/** Sesión del portal de clientes (ingreso con código por correo). */
@Injectable({ providedIn: 'root' })
export class ClienteSesion {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL) + '/api/cliente/auth';

  get sesion(): Sesion | null {
    try {
      const s = JSON.parse(localStorage.getItem(CLIENTE_KEY) ?? 'null') as Sesion | null;
      return s && new Date(s.expira) > new Date() ? s : null;
    } catch {
      return null;
    }
  }

  pedirCodigo(email: string, idioma: string) { return this.http.post<void>(`${this.base}/codigo`, { email, idioma }); }

  verificar(email: string, codigo: string): Observable<Sesion> {
    return new Observable<Sesion>((sub) =>
      this.http.post<Sesion>(`${this.base}/verificar`, { email, codigo }).subscribe({
        next: (s) => { localStorage.setItem(CLIENTE_KEY, JSON.stringify(s)); sub.next(s); sub.complete(); },
        error: (e) => sub.error(e),
      }),
    );
  }

  logout(): void { localStorage.removeItem(CLIENTE_KEY); }
}

/** Agrega el JWT: staff en /api/admin y /api/auth; cliente en /api/cliente (salvo el ingreso). */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (typeof localStorage === 'undefined') return next(req);
  let token: string | undefined;
  if (/\/api\/(admin|auth)\//.test(req.url)) token = inject(AuthStore).sesion?.token;
  else if (/\/api\/cliente\/(?!auth\/)/.test(req.url)) token = inject(ClienteSesion).sesion?.token;
  return next(token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req);
};

export type EstadoCita = 'Solicitada' | 'Confirmada' | 'Atendida' | 'Cancelada' | 'NoAsistio';
export interface CitaAdmin {
  id: number; fechaHora: string; estado: EstadoCita; nombre: string; telefono: string; email: string | null;
  placa: string | null; marcaModelo: string | null; comentario: string | null; esInspeccion: boolean; idioma: string;
  creadoEn: string; servicio: string | null;
}
export interface Testimonio {
  id: number; autor: string; vehiculo: string | null; textoEs: string; textoEn: string | null;
  calificacion: number; fotoUrl: string | null; publicado: boolean; orden: number;
}
export interface Caso { id: number; tituloEs: string; tituloEn: string; marcaModelo: string | null; imagenAntes: string; imagenDespues: string; publicado: boolean; orden: number; }
export type TipoServicio = 'Servicio' | 'Repuesto' | 'Otro';
export interface Servicio {
  id: number; codigo: string | null; nombreEs: string; nombreEn: string; descripcionEs: string | null; descripcionEn: string | null;
  tipo: TipoServicio; categoriaId: number | null; precio: number; precioHasta: number | null; moneda: 'PEN' | 'USD';
  reservableOnline: boolean; duracionMinutos: number | null; orden: number; activo: boolean; paqueteId?: number | null;
}
export interface Categoria { id: number; slug: string; nombreEs: string; nombreEn: string; }

@Injectable({ providedIn: 'root' })
export class AdminApi {
  private readonly http = inject(HttpClient);
  readonly baseUrl = inject(API_BASE_URL);
  private readonly base = this.baseUrl + '/api/admin';

  citas(desde: string, hasta: string, estado?: EstadoCita | ''): Observable<CitaAdmin[]> {
    const p: Record<string, string> = { desde, hasta };
    if (estado) p['estado'] = estado;
    return this.http.get<CitaAdmin[]>(`${this.base}/citas`, { params: p });
  }
  cambiarEstadoCita(id: number, estado: EstadoCita) { return this.http.patch<void>(`${this.base}/citas/${id}`, { estado }); }

  testimonios() { return this.http.get<Testimonio[]>(`${this.base}/testimonios`); }
  guardarTestimonio(t: Omit<Testimonio, 'id'> & { id?: number }) {
    return t.id ? this.http.put<Testimonio>(`${this.base}/testimonios/${t.id}`, t) : this.http.post<Testimonio>(`${this.base}/testimonios`, t);
  }
  borrarTestimonio(id: number) { return this.http.delete<void>(`${this.base}/testimonios/${id}`); }

  casos() { return this.http.get<Caso[]>(`${this.base}/casos`); }
  crearCaso(form: FormData) { return this.http.post<Caso>(`${this.base}/casos`, form); }
  actualizarCaso(c: Caso) { return this.http.put<Caso>(`${this.base}/casos/${c.id}`, c); }
  borrarCaso(id: number) { return this.http.delete<void>(`${this.base}/casos/${id}`); }

  categorias() { return this.http.get<Categoria[]>(`${this.base}/categorias`); }
  servicios() { return this.http.get<Servicio[]>(`${this.base}/servicios`); }
  guardarServicio(s: Omit<Servicio, 'id'> & { id?: number }) {
    return s.id ? this.http.put<Servicio>(`${this.base}/servicios/${s.id}`, s) : this.http.post<Servicio>(`${this.base}/servicios`, s);
  }

  subirImagen(archivo: File) {
    const f = new FormData();
    f.append('archivo', archivo);
    return this.http.post<{ url: string }>(`${this.base}/media`, f);
  }

  clavePush() { return this.http.get<{ publicKey: string | null }>(`${this.base}/push/clave`); }
  suscribirPush(sub: PushSubscriptionJSON) { return this.http.post<void>(`${this.base}/push/suscripciones`, sub); }
}
