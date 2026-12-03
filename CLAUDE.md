# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Platform for Jonny Motors Perú, a multi-brand auto repair shop in Lima. It replaces a legacy Classic ASP + SQL Server system, kept in `Documentacion/Referencia/Sistema Anterior` as reference only.

Everything user-facing is in Spanish, and so is the code: identifiers, comments and commit text. The public web is bilingual ES/EN.

The work is delivered in phases F0–F3; the plan is in `Documentacion/idea-inicial.md`. F0, F1 and F2 are done. F3 (technician app, loyalty, reports) is next.

## Commands

The backend runs from `backend/`:
```powershell
dotnet build
dotnet test                                                 # xUnit, domain + ETL mapping
dotnet test --filter "FullyQualifiedName~Fase2Tests"        # single class / test
dotnet run --project src/JonnyMotors.Api --urls http://localhost:5199
dotnet ef migrations add <Nombre> --project src/JonnyMotors.Infrastructure --startup-project src/JonnyMotors.Api
dotnet ef database update --project src/JonnyMotors.Infrastructure --startup-project src/JonnyMotors.Api
dotnet run --project src/JonnyMotors.Api -- --vapid         # prints a Web Push key pair
dotnet run --project tools/JonnyMotors.Migracion -- --muestra   # legacy ETL dry run (see README)
```

The frontend is an Nx workspace and runs from `frontend/`:
```powershell
npx nx serve web          # 4200 (public site, prerendered)
npx nx serve admin        # 4201 (shop panel)
npx nx serve portal       # 4202 (customer PWA)
npx nx run-many -t build test          # what CI runs (plus dotnet build/test)
npx nx test admin -- -t "texto del test"   # single Vitest test
$env:E2E_API=1; npx nx e2e web-e2e     # Playwright with installed Chrome; booking test needs the API up
```

Every Nx project with a `test` target must have at least one spec file. If it has none, Vitest exits 1 and CI fails.

## Secrets and local config

- Connection string, `Jwt:Key`, admin seed (`Seed:AdminEmail` / `Seed:AdminPassword`), SMTP and `Push:*` live in the API's **user-secrets** (or in environment variables such as `ConnectionStrings__Default`). Never put them in `appsettings*.json`.
- The ETL tool shares the same UserSecretsId as the API.
- `Documentacion/.../admin/main.asp` holds plaintext legacy DB credentials. It must never be pushed to a remote or printed.
- Without SMTP configured, emails are only logged. This includes the customer login code, so in dev the OTP appears in the API log.

## Architecture

### Backend (.NET 10, `backend/`)

The solution is `JonnyMotors.slnx`, with four projects plus the ETL tool:

- **Domain**: entities with behavior, and `DomainException` for rule violations.
  - `OrdenTrabajo` owns the state machine (`Transiciones`, `CambiarEstado`). Repair cannot start without an approved budget.
  - `Presupuesto` owns items, adjustments and totals. Discounts apply to the subtotal; taxes apply to the discounted base. Prices are converted with the budget's `TipoCambio`. It also handles versioning (`CrearNuevaVersion`) and per-item approval (`Responder`).
  - `CodigoAcceso` is the email OTP (SHA256 hash, 10 minutes, 5 attempts).
  - The `Importar*` methods exist only for the legacy ETL.
- **Infrastructure**: `AppDbContext` extends `IdentityDbContext<Usuario>`.
  - EF Core + Npgsql with **snake_case naming**; entity configuration is in `Persistence/Configuraciones.cs`.
  - Email via MailKit, and Web Push.
  - `ColaNotificaciones` is a Channel-based background worker. Endpoints enqueue `EventoNotificacion` records (`CitaCreada`, `OrdenActualizada`, `PresupuestoEnviado`, …) instead of sending email inline.
- **Api**: minimal APIs grouped in `Endpoints/*`.
  - `PublicEndpoints` (`/api/public`): site content, booking, public `track`.
  - `AuthEndpoints` (`/api/auth`): staff login.
  - `AdminEndpoints` and `TallerEndpoints` (`/api/admin`, policy `Staff`).
  - `ClienteEndpoints` (`/api/cliente`, policy `Cliente`; the `auth/` routes are anonymous and rate-limited).
  - `Vistas.cs` holds the shared response shapes.
  - `FiltroDominio` maps `DomainException` to a 400 problem response.
  - Enums travel as strings: a global `JsonStringEnumConverter` is registered.
- **Auth**: JWT for both staff and customers.
  - Staff tokens carry Identity roles (Admin, Recepcion, Tecnico).
  - Customer tokens have `sub=cliente:{id}`, a `cid` claim and role `Cliente`.
- **Realtime**: a SignalR hub at `/hubs/tracking`. The JWT comes in the `access_token` query string.
  - Groups are `ot-{id}` (joined via `SeguirOrden` by the owner, or `SeguirPublico(numero, token)` with no login) and `staff` (via `UnirseStaff`).
  - The server pushes `ordenActualizada`, and clients simply refetch.
- **Correlatives**: OT and budget numbers (`OT-2026-00001`, `PR-…`) come from an atomic upsert on `Correlativo`. Legacy imports use the prefix `LEG-`.
- **`tools/JonnyMotors.Migracion`**: an idempotent ETL from legacy SQL Server, or from JSON files, to PostgreSQL.
  - It always runs in a transaction and rolls back unless `--aplicar` is given.
  - Legacy code mappings are in `Mapeo.cs`.

### Frontend (Nx + Angular 22, `frontend/`)

Conventions: standalone components, signals, OnPush, and Tailwind 4. Inline templates are the norm.

- **`libs/data-access`**: every HTTP client and type.
  - `AdminApi` (F1 content), `TallerApi` (F2 shop operations), `ClienteApi`, and the `AuthStore` / `ClienteSesion` sessions in localStorage.
  - `authInterceptor` picks the staff token for `/api/(admin|auth)/` and the customer token for `/api/cliente/` (except `auth/`).
  - `TiempoReal` is the SignalR wrapper. It is provided per component and rejoins groups on reconnect.
  - `API_BASE_URL` is an injection token set from each app's `environments/`. Production builds swap in `environment.prod.ts` via `fileReplacements`.
- **`libs/ui`**: the logo, the theme toggle (dark/light, stored as `jm-theme`) and the before/after slider. The shared `jm-*` utility classes (`jm-btn-primary`, `jm-input`, `jm-container`, …) and the design tokens live in the apps' Tailwind CSS.
- **`libs/i18n`**: the `I18n` service, with language prefix paths `/es` and `/en`.
- **`apps/web`**: the public site, statically prerendered (no Node on the server).
  - Routes are `/:lang/...`. Pages with a parameter (brands, services) need their params listed in `app.routes.server.ts` (`getPrerenderParams`), and also an entry in `public/sitemap.xml`.
  - Copy lives in `src/app/i18n/{es,en}.ts`, typed so EN must match ES.
  - Business data, photos and per-service SEO pages are in `site.config.ts`. Photo credits are in `credits.json`.
- **`apps/admin`**: the staff panel. Orders kanban is the default route; there are also order detail with the budget editor, clients, services, content and configuration.
- **`apps/portal`**: the customer PWA (Angular service worker, `ngsw-config.json`).
  - Email OTP login, my vehicles, live order and per-item budget approval.
  - Public `/track/:numero?t=token`.
  - The portal has its own small ES/EN dictionary in `src/app/i18n.ts`.

Route params arrive as component inputs (`withComponentInputBinding`).

## Deployment

The target is a Windows VPS with IIS and **no Docker**.

- The API runs under the ASP.NET Core Hosting Bundle, with WebSockets enabled.
- The Angular apps deploy as static `dist/apps/<app>/browser` folders, each with a `web.config` for URL rewrite.
- PostgreSQL runs as a Windows service.

Domains: `jonnymotors.pe` (web), `app.` (portal), `admin.`, `api.`. CORS origins and `UrlPortal` / `UrlAdmin` are in `appsettings.json`.

Notifications are email and Web Push only. WhatsApp appears only as `wa.me` links.
