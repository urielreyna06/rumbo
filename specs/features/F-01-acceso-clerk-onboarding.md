# F-01 · Acceso: landing, autenticación con Clerk y onboarding

**Tipo:** feature nueva sobre la aplicación existente (no reemplaza ni modifica el PRD original)
**Estado:** lista para implementar · **Fecha:** 15 dic 2026
**Diseño:** lienzo de Rumbo, fila "Acceso" → `Landing.dc.html`, `Auth.dc.html`, `Onboarding.dc.html` (también en `design/canvas/`)

---

## 1. Resumen

Rumbo ya funciona como aplicación de un solo usuario local, sin cuentas. Esta feature agrega, **encima de lo que ya corre**:

1. Una **landing page** pública en `/`.
2. **Registro e inicio de sesión** con Clerk (correo + contraseña, Google, LinkedIn y GitHub; verificación de correo y recuperación de contraseña).
3. Un **onboarding** de 4 pasos para cuentas nuevas.
4. **Aislamiento de datos por usuario** en la API, la base de datos y el servidor MCP.

Regla principal: **no romper lo que ya funciona**. Todo entra detrás de un flag (`AUTH_ENABLED`). Con el flag apagado, la app se comporta exactamente como hoy.

## 2. Alcance

| Dentro | Fuera |
|---|---|
| Landing pública con CTA a registro e inicio de sesión | Planes de pago, roles o equipos (organizaciones de Clerk) |
| `<SignIn/>` y `<SignUp/>` de Clerk con estilo y textos de Rumbo | Formularios propios con `useSignIn`/`useSignUp` (opción futura, ver §9) |
| Onboarding de 4 pasos y su guard de rutas | Notificaciones por correo de vacantes |
| `<UserButton/>` en el encabezado de la app | Panel de administración de usuarios |
| `user_id` en las tablas propias de cada usuario y filtro en todas las consultas | Migrar a despliegue público (sigue siendo local) |
| Herramientas MCP limitadas al usuario de la sesión | Webhooks de Clerk (opcional, §7.6) |
| "Borrar todos mis datos" también elimina la cuenta en Clerk | |

## 3. Qué asume esta spec sobre la app actual

Verifica estos puntos en el repo antes de empezar y ajusta la spec si algo no coincide:

- [ ] `apps/web`: React + Vite + React Router (modo declarativo), TanStack Query y un cliente HTTP central para llamar a la API.
- [ ] `apps/api`: Bun + Hono con rutas bajo `/api/v1`, Drizzle ORM y PostgreSQL.
- [ ] `apps/mcp`: servidor MCP propio por HTTP, al que la API llama como cliente.
- [ ] Ninguna tabla tiene hoy `user_id`; los datos pertenecen implícitamente al único usuario local.
- [ ] Las rutas actuales de la app viven en la raíz (`/`, `/perfil`, `/evaluacion`, `/radar`, `/tablero`, `/ajustes`).

## 4. Historias y criterios de aceptación

| ID | Historia | Criterios de aceptación |
|---|---|---|
| ACC-01 | Como visitante, quiero entender qué es Rumbo antes de registrarme. | `/` muestra la landing sin sesión. Botones "Crear cuenta" → `/sign-up` e "Iniciar sesión" → `/sign-in`. Con sesión activa, `/` redirige a `/app`. |
| ACC-02 | Como visitante, quiero crear una cuenta con mi correo o con Google, LinkedIn o GitHub. | Registro con correo pide verificación por código de 6 dígitos. Contraseña mínima de 8 caracteres. Se aceptan términos antes de crear la cuenta. Textos en español. |
| ACC-03 | Como usuario, quiero iniciar sesión y recuperar mi contraseña si la olvido. | Inicio de sesión primero por correo y después contraseña o código. "¿Olvidaste tu contraseña?" envía un código y permite definir una nueva. Errores de Clerk en español. |
| ACC-04 | Como usuario nuevo, quiero configurar mi perfil de búsqueda antes de subir el CV. | Tras el registro, toda ruta `/app/*` redirige a `/onboarding` hasta completarlo. Pasos: nombre y etapa · puesto, modalidad y ubicación · dos confirmaciones obligatorias · resumen y "Subir mi CV". Al terminar se guarda `onboardingComplete = true`. |
| ACC-05 | Como usuario, quiero que mis datos sean solo míos. | Toda consulta de la API filtra por el `userId` de la sesión. Una petición sin sesión válida a `/api/v1/*` (salvo `/health`) responde 401. Un usuario no puede leer ni modificar recursos de otro: responde 404. |
| ACC-06 | Como usuario, quiero que la IA trabaje solo con mi información. | Las herramientas MCP reciben el `userId` desde la API, nunca desde el modelo. Ninguna herramienta acepta un `userId` como argumento. |
| ACC-07 | Como usuario, quiero cerrar sesión y borrar mi cuenta. | `<UserButton/>` en el encabezado con "Cerrar sesión". "Borrar todos mis datos" elimina las filas del usuario y luego su cuenta en Clerk, y termina en la landing. |
| ACC-08 | Como desarrollador, quiero poder apagar la feature. | Con `AUTH_ENABLED=false` (API) y `VITE_AUTH_ENABLED=false` (web) la app funciona igual que antes, usando un usuario local fijo. |

## 5. Flujo

```mermaid
flowchart LR
  V["Visitante"] --> L["/ Landing"]
  L -->|Crear cuenta| SU["/sign-up"]
  L -->|Iniciar sesión| SI["/sign-in"]
  SU --> VE["Verificar correo (código)"]
  VE --> OB["/onboarding (4 pasos)"]
  SI -->|onboarding incompleto| OB
  SI -->|onboarding completo| APP["/app (Inicio y carga del CV)"]
  OB --> APP
  APP -->|UserButton · Cerrar sesión| L
```

## 6. Rutas del frontend

| Ruta | Acceso | Contenido |
|---|---|---|
| `/` | Pública | Landing. Con sesión → redirige a `/app`. |
| `/sign-in/*` | Pública | `<SignIn routing="path" path="/sign-in" />` |
| `/sign-up/*` | Pública | `<SignUp routing="path" path="/sign-up" />` |
| `/onboarding` | Con sesión | Onboarding. Si ya está completo → `/app`. |
| `/app/*` | Con sesión + onboarding completo | Las pantallas actuales: `/app` (Inicio), `/app/perfil`, `/app/evaluacion`, `/app/radar`, `/app/tablero`, `/app/ajustes`. |

Mover las rutas actuales bajo `/app` es el único cambio en las pantallas existentes, además del encabezado. Agrega redirecciones de las rutas viejas (`/perfil` → `/app/perfil`, etc.) para no romper enlaces.

## 7. Cambios por capa

### 7.1 Clerk (panel)

1. Crear la aplicación en el panel de Clerk (instancia de desarrollo).
2. Activar **correo + contraseña** con verificación por código, y los proveedores **Google, LinkedIn (OIDC) y GitHub**.
3. Rutas de la cuenta: sign-in `/sign-in`, sign-up `/sign-up`, después del registro `/onboarding`, después del inicio de sesión `/app`.
4. **Personalizar el token de sesión** para incluir los metadatos públicos. Así el frontend y la API leen `onboardingComplete` sin llamar a Clerk:
   ```json
   { "metadata": "{{user.public_metadata}}" }
   ```

### 7.2 Web (`apps/web`)

**Dependencias:** `@clerk/react` y `@clerk/localizations`. Desde Core 3 (marzo 2026) el SDK se llama `@clerk/react`; los ejemplos con `@clerk/clerk-react` son de la versión anterior.

1. **`main.tsx`:** envolver la app con `<ClerkProvider>` usando `VITE_CLERK_PUBLISHABLE_KEY`, `localization={esES}` y `appearance` con los tokens de Rumbo:
   ```ts
   appearance={{ variables: { colorPrimary: '#0B6A8C', borderRadius: '8px', fontFamily: 'Inter, system-ui, sans-serif' } }}
   ```
   En modo oscuro, cambiar `colorPrimary` a `#5BB8DC` (o usar el tema `dark` de `@clerk/themes`).
2. **Guards** (`src/auth/`):
   - `RequireAuth`: sin sesión → `/sign-in`. Usar `useAuth()` (`isLoaded`, `isSignedIn`) y mostrar un skeleton mientras `!isLoaded`.
   - `RequireOnboarding`: si `sessionClaims.metadata.onboardingComplete !== true` → `/onboarding`.
   - Con `VITE_AUTH_ENABLED=false`, los dos guards devuelven `children` sin comprobar nada.
3. **Cliente HTTP:** agregar `Authorization: Bearer ${await getToken()}` a cada petición (`useAuth().getToken`). Centralizarlo en el cliente existente para no tocar cada llamada.
4. **Encabezado:** reemplazar el botón de tema por `<UserButton afterSignOutUrl="/" />` + botón de tema. Mostrar el nombre del CV activo igual que hoy.
5. **Landing (`src/pages/Landing.tsx`)** y **Onboarding (`src/pages/Onboarding/`)**: implementar según el lienzo.
6. **Onboarding — envío:** `PUT /api/v1/me/onboarding` y, al responder 200, `await user.reload()` y `getToken({ skipCache: true })` para que el token traiga `onboardingComplete = true` antes de navegar a `/app`.

### 7.3 API (`apps/api`)

**Dependencias:** `@clerk/hono` (paquete oficial; reemplaza al antiguo `@hono/clerk-auth`).

1. **Middleware:** `app.use('/api/v1/*', clerkMiddleware())` y un middleware `requireUser` que:
   - con `AUTH_ENABLED=true`: lee `getAuth(c).userId`; si no hay → `401 { error: 'unauthorized' }`;
   - con `AUTH_ENABLED=false`: usa `LOCAL_USER_ID` (por defecto `local`);
   - guarda el resultado en `c.set('userId', …)`.
   `/api/v1/health` queda fuera del middleware.
2. **Repositorios:** cada consulta de Drizzle recibe `userId` y lo usa en el `where`. Regla de revisión: **ninguna consulta a una tabla propia sin `eq(table.userId, userId)`**. Si el recurso existe pero es de otro usuario → 404 (no 403, para no revelar que existe).
3. **Endpoints nuevos:**

   | Método | Ruta | Uso |
   |---|---|---|
   | GET | `/api/v1/me` | Perfil de búsqueda del usuario y `onboardingComplete` |
   | PUT | `/api/v1/me/onboarding` | Guarda nombre, etapa, puesto, modalidades y ubicación en `user_profile`; marca `onboardingComplete: true` en `publicMetadata` con el cliente de Clerk (`c.get('clerk').users.updateUserMetadata`) |

   Esquema Zod de `PUT /me/onboarding`:
   ```ts
   z.object({
     displayName: z.string().min(1).max(80),
     stage: z.enum(['estudiante', 'egresado', 'junior', 'cambio']),
     targetRole: z.string().min(2).max(120),
     modalities: z.array(z.enum(['presencial', 'hibrido', 'remoto'])).min(1),
     location: z.string().min(2).max(80),
     acks: z.object({ scoreIsIndicative: z.literal(true), userDecides: z.literal(true) }),
   })
   ```
4. **Radar:** el término sugerido de búsqueda sale de `user_profile.target_role` y la ubicación de `user_profile.location`.
5. **`DELETE /api/v1/me/data`:** en una transacción, borra las filas del usuario; después llama a `users.deleteUser(userId)` en Clerk. Si Clerk falla, responde 502 y deja registro para reintentar (los datos ya están borrados).

### 7.4 Base de datos (migración con Drizzle)

**Tabla nueva:**

```ts
user_profile: {
  user_id: text PK,                 // id de Clerk (user_...)
  display_name: text not null,
  stage: text not null,
  target_role: text not null,
  modalities: text[] not null,
  location: text not null,
  onboarding_completed_at: timestamptz,
  created_at, updated_at
}
```

**Columna `user_id text` en las tablas que pertenecen a una persona.** Ajusta los nombres a tu esquema real:

| Tabla | ¿`user_id`? | Nota |
|---|---|---|
| `cv`, `cv_version` | Sí | |
| `evaluation`, `finding` | Sí en `evaluation` | `finding` hereda por FK; agregarlo también si se consulta suelto |
| `job_match` | Sí | La compatibilidad depende del CV de cada persona |
| `application`, `application_event` | Sí en `application` | |
| `ai_call` | Sí | Para costo por usuario en Ajustes |
| `job` (vacantes) | **No** | Las vacantes son compartidas; no duplicar por usuario |

**Migración en tres pasos, sin perder los datos actuales:**

1. Agregar `user_id` como **nullable** + índice (`CREATE INDEX … ON <tabla>(user_id)`).
2. Rellenar los datos existentes con `LOCAL_USER_ID` (`UPDATE … SET user_id = 'local' WHERE user_id IS NULL`).
3. Volver la columna `NOT NULL`.

**Reclamar los datos locales:** un script `bun run claim-local-data --user <clerkUserId>` reasigna las filas de `local` a tu cuenta de Clerk después de tu primer inicio de sesión, para conservar el CV y las postulaciones de la demo.

### 7.5 Servidor MCP (`apps/mcp`)

Este es el punto de seguridad más importante: **el modelo nunca decide de quién son los datos.**

1. La API abre la sesión MCP con un encabezado interno `X-Rumbo-User: <userId>`, firmado con HMAC (`MCP_INTERNAL_SECRET`) junto con un timestamp para evitar que se reutilice.
2. El servidor MCP valida la firma al inicio de cada petición y deja el `userId` en el contexto de la sesión.
3. Todas las herramientas (`get_cv_text`, `save_findings`, `search_jobs`, `get_match`, …) toman el `userId` del contexto. **Ningún esquema de herramienta incluye `userId`**; si el modelo lo intenta pasar, se ignora.
4. El servidor MCP solo escucha en la red interna de Docker Compose (sin puerto publicado al host).

### 7.6 Opcional: webhook de Clerk

`POST /api/v1/webhooks/clerk` con verificación de firma (Svix, `CLERK_WEBHOOK_SIGNING_SECRET`) para el evento `user.deleted`: borra los datos si alguien elimina su cuenta desde el `<UserButton/>`. Si no se implementa, desactivar "Eliminar cuenta" en el perfil de Clerk y dejar solo "Borrar todos mis datos" de Ajustes.

## 8. Variables de entorno

| Variable | Dónde | Ejemplo |
|---|---|---|
| `VITE_CLERK_PUBLISHABLE_KEY` | web | `pk_test_…` |
| `VITE_AUTH_ENABLED` | web | `true` |
| `CLERK_PUBLISHABLE_KEY` | api | `pk_test_…` |
| `CLERK_SECRET_KEY` | api | `sk_test_…` |
| `AUTH_ENABLED` | api | `true` |
| `LOCAL_USER_ID` | api | `local` |
| `MCP_INTERNAL_SECRET` | api y mcp | cadena aleatoria de 32+ bytes |
| `CLERK_WEBHOOK_SIGNING_SECRET` | api (opcional) | `whsec_…` |

Agregarlas a `.env.example` y a `docker-compose.yml`. **Nunca** commitear las claves reales.

## 9. Decisiones y riesgos

| Tema | Decisión | Riesgo / mitigación |
|---|---|---|
| Componentes de Clerk vs. formularios propios | Usar `<SignIn/>` y `<SignUp/>` con `appearance` | Quedan parecidos al diseño, no idénticos. Los formularios propios (`useSignIn`, `useSignUp`) quedan como mejora. |
| Proveedores sociales | Google, LinkedIn (OIDC), GitHub | En desarrollo, Clerk usa credenciales compartidas; para producción hay que registrar apps propias en cada proveedor. |
| Datos existentes | Migración en 3 pasos + script de reclamo | Probar la migración en una copia de la base antes. |
| MCP multiusuario | `userId` firmado desde la API | Revisar que ninguna herramienta lea el usuario de sus argumentos. |
| Flag de la feature | `AUTH_ENABLED` / `VITE_AUTH_ENABLED` | Permite volver al modo local para la demo si algo falla. |

## 10. Plan de trabajo (PRs pequeños)

| PR | Contenido | Depende de |
|---|---|---|
| 1 | Flag + `ClerkProvider` + rutas `/sign-in`, `/sign-up`; mover pantallas a `/app/*` con redirecciones | — |
| 2 | Landing page | 1 |
| 3 | API: `clerkMiddleware`, `requireUser`, token en el cliente HTTP | 1 |
| 4 | Migración `user_id` + `user_profile` + filtros en repositorios + script de reclamo | 3 |
| 5 | Onboarding (web) + `GET /me` y `PUT /me/onboarding` + guard | 3, 4 |
| 6 | MCP con `userId` firmado | 4 |
| 7 | `UserButton`, "Borrar todos mis datos" con Clerk, webhook opcional | 5 |
| 8 | Pruebas de aislamiento y E2E | 2–7 |

**Ruta mínima si hay poco tiempo:** PR 1 + PR 2 + PR 3 con `AUTH_ENABLED=true` y un solo usuario de prueba. Eso ya muestra landing → registro → app. El aislamiento completo (PR 4 y 6) es lo que vuelve la app realmente multiusuario.

## 11. Pruebas

- **Unitarias (API):** `requireUser` con y sin token; con el flag apagado usa `LOCAL_USER_ID`.
- **Aislamiento:** con dos usuarios de prueba, A no puede leer, editar ni borrar el CV, las evaluaciones ni las postulaciones de B (respuesta 404). Cubrir cada endpoint.
- **MCP:** una llamada sin firma o con firma vencida es rechazada; una herramienta con un `userId` en los argumentos lo ignora.
- **E2E (Playwright):** landing → registro → código → onboarding → `/app`; inicio de sesión de un usuario con onboarding completo va directo a `/app`; cerrar sesión vuelve a la landing. Para automatizar Clerk en pruebas, usar sus utilidades de testing (`@clerk/testing`) y usuarios de prueba; verifica el paquete y la versión en la documentación de Clerk.
- **Regresión:** toda la suite actual pasa con `AUTH_ENABLED=false`.

## 12. Definición de terminado

- [ ] Todos los criterios ACC-01 a ACC-08 se cumplen.
- [ ] Con el flag apagado, la app funciona igual que antes (suite actual en verde).
- [ ] Ninguna consulta a tablas propias sin filtro por `user_id` (revisado en el PR).
- [ ] Ninguna herramienta MCP acepta `userId` como argumento.
- [ ] `.env.example` y `docker-compose.yml` actualizados; sin claves en el repo.
- [ ] El diagrama de arquitectura y el PRD reciben un anexo con Clerk como servicio de terceros (sin modificar el contenido original).

## Referencias

- Clerk · React Quickstart: https://clerk.com/docs/react/getting-started/quickstart
- Clerk · `<ClerkProvider>`: https://clerk.com/docs/react/reference/components/clerk-provider
- Clerk para Hono (`@clerk/hono`): https://www.npmjs.com/package/@clerk/hono

---

## Anexo de adaptación (Council 2026-12-15)

Tras un council de 4 voces (Architect, Skeptic, Critic, Pragmatist) sobre el código real del repositorio y los aprendizajes previos de Clerk (Damas y ChambApp), se adopta la implementación de F-01 con estas adaptaciones al stack real:

1. **Sin dependencias del panel de Clerk (Dashboard):** se reutilizan las credenciales compartidas de desarrollo (`CLERK_SECRET_KEY`, `CLERK_PUBLISHABLE_KEY`, `VITE_CLERK_PUBLISHABLE_KEY`) sin requerir configuración de custom JWT claims ni webhooks Svix. El estado `onboardingComplete` se resuelve desde PostgreSQL (`user_profile` vía `GET /api/v1/me`, con espejo best-effort en `publicMetadata`). Las rutas de redirect se declaran explícitamente en `<ClerkProvider>`, `<SignIn/>` y `<SignUp/>`.
2. **Middleware de API con `@clerk/backend`:** en lugar de `@clerk/hono`, `apps/api/src/middleware/auth.ts` usa el `verifyToken` standalone y `createClerkClient` de `@clerk/backend` (aprendizaje de Damas y compatibilidad directa con Bun + Hono + DI en pruebas). Se redactan secretos (`sk_*` y `Bearer`) en logs y nunca se expone `userId`/`clerkId` en respuestas públicas como `/api/v1/me` (aprendizajes de ChambApp).
3. **Unificación y seguridad en capa API/DB/Web:**
   - Todos los componentes web que llamaban `fetch("/api/v1/...")` directo (`EnglishCvModal`, `FollowUpModal`, `InterviewDrawer`, `SavedSearchToggle`, `TailorModal`) pasan por un único `apiFetch` autenticado en `apps/web/src/lib/api.ts`, con guardia de token nulo.
   - En `apps/web`: `getToken` nunca entra en arrays de dependencias de `useEffect`/`useCallback` (ref mutable), se espera `isLoaded`, los guards usan watchdog de 8 s con botón «Reintentar» y renderizan `<Outlet />` (aprendizajes de Damas).
   - `DELETE /api/v1/me/data` con `AUTH_ENABLED=true` elimina en transacción solo las filas del `userId` autenticado (`WHERE user_id = $1`, nunca `TRUNCATE ... CASCADE`), conservando `job` compartido y los datos de otros usuarios; con `AUTH_ENABLED=false` conserva `store.clear()`.
   - `createInterviewService()` y `createSavedSearchService()` quedan aislados por `userId`.
   - `GET /api/v1/health` mantiene acceso público para probes de infraestructura, pero con `AUTH_ENABLED=true` solo devuelve `ai_cost_usd` del usuario autenticado (ceros cuando no hay sesión válida) para no filtrar gasto entre usuarios.
   - `initializePostgres` ejecuta de forma idempotente todas las migraciones (`0001`–`0004`).
4. **Ruteo dual-mode sin regresiones:** con `VITE_AUTH_ENABLED=false` se preservan las rutas actuales (`/`, `/perfil`, `/evaluacion`, `/radar`, `/tablero`, `/ajustes`) y las suites Playwright existentes. Con `VITE_AUTH_ENABLED=true`, `/` muestra `Landing`, `/sign-in/*` y `/sign-up/*` montan Clerk en español (`esES`), `/onboarding` ejecuta el asistente de 4 pasos, `/app/*` aloja la app protegida y las rutas legadas redirigen a `/app/*`.
5. **Secuencia de ejecución en 2 olas paralelas:** Wave 0 (esquemas y dependencias) → Wave 1 (`apps/api` + DB || `apps/web`) → Wave 2 (`apps/mcp` HMAC `X-Rumbo-User` || infra/docs/E2E).
