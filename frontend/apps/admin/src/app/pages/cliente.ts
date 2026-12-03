import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ClienteDetalle, ClienteForm, MarcaModelos, TallerApi, VehiculoCliente, VehiculoForm, erroresDeCampo } from '@jm/data-access';
import { Observable } from 'rxjs';
import { ETIQUETA_OT, fecha } from '../shared/formato';

@Component({
  selector: 'jm-cliente',
  imports: [RouterLink, ReactiveFormsModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a routerLink="/clientes" class="jm-link text-sm font-bold">← Clientes</a>
    <h1 class="mt-4 text-5xl font-bold">{{ esNuevo() ? 'Nuevo cliente' : (cliente()?.nombres + ' ' + (cliente()?.apellidos ?? '')) }}</h1>

    <div class="mt-8 grid gap-8 xl:grid-cols-2">
      <form class="grid gap-4 self-start rounded-2xl border border-line bg-surface p-6 md:grid-cols-2" [formGroup]="form" (ngSubmit)="guardar()" novalidate>
        <h2 class="text-2xl font-bold md:col-span-2">Datos</h2>
        <div><label class="jm-label" for="c-td">Tipo de documento</label>
          <select id="c-td" class="jm-input" formControlName="tipoDocumento"><option value="DNI">DNI</option><option value="RUC">RUC</option><option value="CE">Carné de extranjería</option><option value="Pasaporte">Pasaporte</option></select></div>
        <div><label class="jm-label" for="c-nd">Número</label><input id="c-nd" class="jm-input" formControlName="nroDocumento" inputmode="numeric" />
          @if (errores()['nroDocumento']) { <p class="mt-1 text-sm text-red-500">{{ errores()['nroDocumento'] }}</p> }</div>
        <div><label class="jm-label" for="c-no">Nombres o razón social</label><input id="c-no" class="jm-input" formControlName="nombres" />
          @if (errores()['nombres']) { <p class="mt-1 text-sm text-red-500">{{ errores()['nombres'] }}</p> }</div>
        <div><label class="jm-label" for="c-ap">Apellidos</label><input id="c-ap" class="jm-input" formControlName="apellidos" /></div>
        <div><label class="jm-label" for="c-em">Correo (para avisos y portal)</label><input id="c-em" type="email" class="jm-input" formControlName="email" />
          @if (errores()['email']) { <p class="mt-1 text-sm text-red-500">{{ errores()['email'] }}</p> }</div>
        <div><label class="jm-label" for="c-t1">Celular</label><input id="c-t1" type="tel" class="jm-input" formControlName="telefono1" /></div>
        <div><label class="jm-label" for="c-t2">Teléfono 2</label><input id="c-t2" type="tel" class="jm-input" formControlName="telefono2" /></div>
        <div><label class="jm-label" for="c-fn">Fecha de nacimiento</label><input id="c-fn" type="date" class="jm-input" formControlName="fechaNacimiento" /></div>
        <div class="md:col-span-2"><label class="jm-label" for="c-di">Dirección</label><input id="c-di" class="jm-input" formControlName="direccion" /></div>
        <div><label class="jm-label" for="c-ds">Distrito</label><input id="c-ds" class="jm-input" formControlName="distrito" /></div>
        <div><label class="jm-label" for="c-id">Idioma de los avisos</label><select id="c-id" class="jm-input" formControlName="idiomaPreferido"><option value="es">Español</option><option value="en">English</option></select></div>
        @if (errores()['general']) { <p class="text-red-500 md:col-span-2" role="alert">{{ errores()['general'] }}</p> }
        <div class="flex items-center gap-4 md:col-span-2">
          <button type="submit" class="jm-btn-primary">{{ esNuevo() ? 'Crear cliente' : 'Guardar' }}</button>
          @if (guardado()) { <span class="text-sm text-emerald-600">Guardado</span> }
        </div>
      </form>

      @if (!esNuevo()) {
        <section aria-labelledby="veh-h">
          <div class="flex items-center justify-between">
            <h2 id="veh-h" class="text-3xl font-bold">Vehículos</h2>
            <button type="button" class="jm-btn-ghost" (click)="editarVehiculo(null)">Agregar vehículo</button>
          </div>

          @if (vehiculoEdit() !== undefined) {
            <form class="mt-4 grid gap-4 rounded-2xl border border-accent bg-surface p-6 md:grid-cols-2" (ngSubmit)="guardarVehiculo()">
              <div><label class="jm-label" for="v-pl">Placa</label><input id="v-pl" name="pl" class="jm-input uppercase" [(ngModel)]="v.placa" />
                @if (erroresV()['placa']) { <p class="mt-1 text-sm text-red-500">{{ erroresV()['placa'] }}</p> }</div>
              <div><label class="jm-label" for="v-ma">Marca</label>
                <select id="v-ma" name="ma" class="jm-input" [(ngModel)]="v.marcaId" (ngModelChange)="v.modeloId = null">
                  <option [ngValue]="0">Elegir…</option>
                  @for (m of marcas(); track m.id) { <option [ngValue]="m.id">{{ m.nombre }}</option> }
                </select>
                @if (erroresV()['marcaId']) { <p class="mt-1 text-sm text-red-500">{{ erroresV()['marcaId'] }}</p> }
                <div class="mt-2 flex gap-2"><input name="nm" class="jm-input" placeholder="¿Otra marca?" [(ngModel)]="marcaNueva" aria-label="Nueva marca" />
                  <button type="button" class="jm-btn-ghost !px-4" (click)="crearMarca()" [disabled]="!marcaNueva.trim()">Crear</button></div>
              </div>
              <div><label class="jm-label" for="v-mo">Modelo</label>
                <select id="v-mo" name="mo" class="jm-input" [(ngModel)]="v.modeloId">
                  <option [ngValue]="null">Otro / escribir</option>
                  @for (m of modelosDe(v.marcaId); track m.id) { <option [ngValue]="m.id">{{ m.nombre }}</option> }
                </select>
                @if (v.modeloId === null) { <input name="mn" class="jm-input mt-2" placeholder="Nombre del modelo" [(ngModel)]="v.modeloNuevo" aria-label="Nombre del modelo" /> }
              </div>
              <div><label class="jm-label" for="v-an">Año</label><input id="v-an" name="an" type="number" class="jm-input" [(ngModel)]="v.anio" /></div>
              <div><label class="jm-label" for="v-co">Color</label><input id="v-co" name="co" class="jm-input" [(ngModel)]="v.color" /></div>
              <div><label class="jm-label" for="v-km">Kilometraje</label><input id="v-km" name="km" type="number" class="jm-input" [(ngModel)]="v.kilometraje" /></div>
              <div><label class="jm-label" for="v-vi">VIN / chasis</label><input id="v-vi" name="vi" class="jm-input uppercase" [(ngModel)]="v.vin" /></div>
              <div><label class="jm-label" for="v-nm">N.º de motor</label><input id="v-nm" name="nmo" class="jm-input" [(ngModel)]="v.nroMotor" /></div>
              @if (erroresV()['general']) { <p class="text-red-500 md:col-span-2" role="alert">{{ erroresV()['general'] }}</p> }
              <div class="flex gap-3 md:col-span-2">
                <button type="submit" class="jm-btn-primary">Guardar vehículo</button>
                <button type="button" class="jm-btn-ghost" (click)="vehiculoEdit.set(undefined)">Cancelar</button>
              </div>
            </form>
          }

          <ul class="mt-4 space-y-4">
            @for (x of cliente()?.vehiculos ?? []; track x.id) {
              <li class="rounded-2xl border border-line bg-surface p-5">
                <div class="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p class="font-display text-3xl font-bold">{{ x.placa }}</p>
                    <p>{{ x.marca }} {{ x.modelo }} {{ x.anio }} · {{ x.color }}</p>
                    @if (x.kilometraje) { <p class="text-sm text-muted">{{ x.kilometraje.toLocaleString('es-PE') }} km</p> }
                  </div>
                  <button type="button" class="jm-link text-sm font-bold" (click)="editarVehiculo(x)">Editar</button>
                </div>
                @if (x.ordenes.length) {
                  <ul class="mt-3 space-y-1 border-t border-line pt-3 text-sm">
                    @for (o of x.ordenes; track o.id) {
                      <li><a [routerLink]="['/ordenes', o.id]" class="jm-link font-bold">{{ o.numero }}</a> · {{ f(o.fechaIngreso) }} · {{ etiqueta[o.estado] }}</li>
                    }
                  </ul>
                }
              </li>
            } @empty { <li class="text-muted">Sin vehículos registrados.</li> }
          </ul>
        </section>
      }
    </div>
  `,
})
export class ClientePage {
  readonly id = input.required<string>();
  private readonly api = inject(TallerApi);
  private readonly router = inject(Router);
  protected readonly etiqueta = ETIQUETA_OT;
  protected readonly f = fecha;
  protected readonly esNuevo = computed(() => this.id() === 'nuevo');
  protected readonly cliente = signal<ClienteDetalle | null>(null);
  protected readonly marcas = signal<MarcaModelos[]>([]);
  protected readonly errores = signal<Record<string, string>>({});
  protected readonly erroresV = signal<Record<string, string>>({});
  protected readonly guardado = signal(false);
  /** undefined = cerrado; null = nuevo; objeto = edición. */
  protected readonly vehiculoEdit = signal<VehiculoCliente | null | undefined>(undefined);
  protected v: VehiculoForm = this.vacio();
  protected marcaNueva = '';
  protected modelosDe(marcaId: number) { return this.marcas().find((m) => m.id === marcaId)?.modelos ?? []; }

  protected readonly form = inject(FormBuilder).nonNullable.group({
    tipoDocumento: ['DNI' as ClienteForm['tipoDocumento']], nroDocumento: ['', Validators.required], nombres: ['', Validators.required],
    apellidos: [''], direccion: [''], distrito: [''], email: [''], telefono1: [''], telefono2: [''], fechaNacimiento: [''], idiomaPreferido: ['es'],
  });

  constructor() {
    this.api.marcas().subscribe((m) => this.marcas.set(m));
    effect(() => { if (!this.esNuevo()) this.cargar(); });
  }

  private vacio(): VehiculoForm {
    return { placa: '', marcaId: 0, modeloId: null, modeloNuevo: '', color: '', anio: null, vin: '', nroMotor: '', kilometraje: null };
  }

  private cargar(): void {
    this.api.cliente(Number(this.id())).subscribe((c) => {
      this.cliente.set(c);
      this.form.reset({ ...c, apellidos: c.apellidos ?? '', direccion: c.direccion ?? '', distrito: c.distrito ?? '', email: c.email ?? '',
        telefono1: c.telefono1 ?? '', telefono2: c.telefono2 ?? '', fechaNacimiento: c.fechaNacimiento ?? '' });
    });
  }

  protected guardar(): void {
    const raw = this.form.getRawValue();
    const datos: ClienteForm = { ...raw, apellidos: raw.apellidos || null, direccion: raw.direccion || null, distrito: raw.distrito || null,
      email: raw.email || null, telefono1: raw.telefono1 || null, telefono2: raw.telefono2 || null, fechaNacimiento: raw.fechaNacimiento || null };
    this.errores.set({});
    const fin = { error: (e: unknown) => this.errores.set({ general: 'Revisa los datos.', ...erroresDeCampo(e) }) };
    if (this.esNuevo()) this.api.crearCliente(datos).subscribe({ ...fin, next: (r) => this.router.navigate(['/clientes', r.id]) });
    else this.api.actualizarCliente(Number(this.id()), datos).subscribe({ ...fin, next: () => { this.guardado.set(true); setTimeout(() => this.guardado.set(false), 2000); this.cargar(); } });
  }

  protected editarVehiculo(x: VehiculoCliente | null): void {
    this.v = x ? { placa: x.placa, marcaId: x.marcaId, modeloId: x.modeloId, modeloNuevo: '', color: x.color, anio: x.anio, vin: x.vin, nroMotor: x.nroMotor, kilometraje: x.kilometraje } : this.vacio();
    this.erroresV.set({});
    this.vehiculoEdit.set(x);
  }

  protected crearMarca(): void {
    this.api.crearMarca(this.marcaNueva.trim()).subscribe({
      next: (m) => { this.marcas.update((l) => [...l, { ...m, modelos: [] }].sort((a, b) => a.nombre.localeCompare(b.nombre))); this.v.marcaId = m.id; this.marcaNueva = ''; },
      error: (e) => this.erroresV.set(erroresDeCampo(e)),
    });
  }

  protected guardarVehiculo(): void {
    const x = this.vehiculoEdit();
    const datos = { ...this.v, modeloNuevo: this.v.modeloId ? null : this.v.modeloNuevo || null };
    const obs: Observable<unknown> = x ? this.api.actualizarVehiculo(x.id, datos) : this.api.crearVehiculo(Number(this.id()), datos);
    obs.subscribe({
      next: () => { this.vehiculoEdit.set(undefined); this.cargar(); this.api.marcas().subscribe((m) => this.marcas.set(m)); },
      error: (e) => this.erroresV.set({ general: 'Revisa los datos del vehículo.', ...erroresDeCampo(e) }),
    });
  }
}
