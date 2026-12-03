import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { API_BASE_URL, authInterceptor, erroresDeCampo } from './api';

const sesion = (token: string) => JSON.stringify({ token, expira: new Date(Date.now() + 3600_000).toISOString(), nombre: 'X', email: 'x@x', roles: [] });

describe('authInterceptor', () => {
  let http: HttpClient;
  let ctrl: HttpTestingController;

  beforeEach(() => {
    localStorage.setItem('jm-admin-token', sesion('STAFF'));
    localStorage.setItem('jm-cliente-token', sesion('CLIENTE'));
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting(), { provide: API_BASE_URL, useValue: 'http://api' }],
    });
    http = TestBed.inject(HttpClient);
    ctrl = TestBed.inject(HttpTestingController);
  });

  afterEach(() => localStorage.clear());

  const auth = (url: string) => {
    http.get(url).subscribe();
    const req = ctrl.expectOne(url);
    const h = req.request.headers.get('Authorization');
    req.flush({});
    return h;
  };

  it('usa el token del staff en /api/admin', () => expect(auth('http://api/api/admin/ordenes')).toBe('Bearer STAFF'));
  it('usa el token del cliente en /api/cliente', () => expect(auth('http://api/api/cliente/vehiculos')).toBe('Bearer CLIENTE'));
  it('no envía token al pedir el código de ingreso', () => expect(auth('http://api/api/cliente/auth/codigo')).toBeNull());
  it('no envía token a la API pública', () => expect(auth('http://api/api/public/servicios')).toBeNull());

  it('ignora sesiones vencidas', () => {
    localStorage.setItem('jm-admin-token', JSON.stringify({ token: 'VIEJO', expira: '2000-01-01T00:00:00Z' }));
    expect(auth('http://api/api/admin/ordenes')).toBeNull();
  });
});

describe('erroresDeCampo', () => {
  it('pasa las claves a camelCase y toma el primer mensaje', () => {
    expect(erroresDeCampo({ error: { errors: { NroDocumento: ['Ya existe', 'otro'] } } })).toEqual({ nroDocumento: 'Ya existe' });
  });
});
