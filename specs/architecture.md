# Rumbo — Arquitectura de alto nivel

**Proyecto final · Tópicos Especiales II (1GS-241) · II semestre 2026**
Versión inicial (29 nov 2026, rev. 2: se incorpora Scrapling al crawler). La versión final se actualiza en este mismo archivo al cierre del proyecto.

---

## 1. Diagrama

![Arquitectura de alto nivel de Rumbo](diagrams/arquitectura-alto-nivel.png)

Fuente editable: [`diagrams/arquitectura-alto-nivel.svg`](diagrams/arquitectura-alto-nivel.svg). La misma vista en Mermaid (se renderiza en GitHub y VS Code):

```mermaid
flowchart LR
  U["Persona usuaria<br/>navegador web"]
  subgraph DC["Docker Compose · despliegue local"]
    FE["Frontend<br/>React · Tailwind · TypeScript"]
    BE["Backend API<br/>Bun · Hono · TypeScript<br/>motor de reglas + orquestador IA"]
    MCP["Servidor MCP<br/>TypeScript · MCP SDK"]
    DB[("Base de datos<br/>PostgreSQL")]
    CR["Crawler<br/>Python · FastAPI<br/>Scrapling + JobSpy"]
  end
  LLM["Modelo de lenguaje<br/>Claude · API de Anthropic"]
  P["Portales de empleo<br/>Panamá"]

  U -- HTTPS --> FE
  FE -- "REST (JSON)" --> BE
  BE -- "tool use" --> LLM
  BE -- MCP --> MCP
  BE -- SQL --> DB
  MCP -- SQL --> DB
  MCP -- búsqueda --> CR
  CR -- vacantes --> DB
  CR -- HTTP --> P
```

## 2. Capas y stack tecnológico

| Capa | Componente | Stack |
|---|---|---|
| Presentación | **Frontend** | React, Tailwind CSS, TypeScript (SPA servida por Nginx) |
| Aplicación | **Backend API** | Bun, Hono, TypeScript. Contiene el motor de reglas (puntaje ATS y compatibilidad) y el orquestador de agentes IA |
| Integración de IA | **Servidor MCP** | TypeScript, SDK oficial de Model Context Protocol |
| Inteligencia | **Modelo de lenguaje** *(externo)* | Claude mediante la API de Anthropic |
| Recolección de datos | **Crawler** | Python, FastAPI, Scrapling + JobSpy |
| Datos | **Base de datos** | PostgreSQL con Drizzle ORM |
| Fuente | **Portales de empleo** *(externo)* | Portales con vacantes de Panamá |
| Infraestructura | Docker Compose | Un contenedor por componente; despliegue local |

El detalle de librerías, agentes, herramientas MCP, modelo de datos y endpoints está en el PRD y en `specs/api.md` y `specs/data-model.md`.

## 3. Cómo se integra la IA

- El backend sigue **pasos fijos** (no es un agente autónomo) y usa cuatro agentes: extractor de perfil, revisor adversarial, analista de vacantes y explicador de compatibilidad.
- **Toda la IA generativa pasa por MCP:** el backend es cliente del servidor MCP, entrega sus herramientas a Claude y ejecuta cada llamada a través de él. Ningún agente toca la base de datos o el crawler por otra vía.
- **Los números no los pone la IA:** el puntaje ATS y la compatibilidad salen del motor de reglas; la IA solo encuentra problemas con cita textual y explica resultados. El backend descarta cualquier hallazgo cuya cita no exista en el CV.

## 4. Flujos principales

1. **Subir CV:** Frontend → Backend extrae el texto del PDF → agente extractor (vía MCP) → perfil editable. Nada se guarda hasta que la persona confirma.
2. **Evaluar y mejorar:** motor de reglas calcula el puntaje → revisor adversarial genera hallazgos con cita → la persona aplica un cambio → nueva versión del CV con puntaje recalculado.
3. **Buscar vacantes:** Backend → herramienta MCP de búsqueda → Crawler consulta el portal, normaliza y deduplica → Base de datos → motor de reglas calcula la compatibilidad; la IA explica solo el top 10.
4. **Seguimiento:** el tablero registra cada postulación y sus cambios de estado con fecha.

## 5. Evaluación de Scrapling para el crawler

Repositorio evaluado: [D4Vinci/Scrapling](https://github.com/D4Vinci/Scrapling).

| Criterio | Resultado |
|---|---|
| Qué es | Framework de scraping en Python que une peticiones HTTP, navegadores, parsing y crawling concurrente en una sola librería |
| Licencia | BSD-3-Clause (compatible con el proyecto) |
| Requisitos | Python 3.10+; el parser se instala solo, y los fetchers y spiders requieren `scrapling[fetchers]` más la descarga de navegadores |
| Fetchers | `Fetcher` HTTP rápido con huellas TLS de navegador; `StealthyFetcher` con navegador completo (Playwright) |
| Parsing | CSS, XPath, texto y regex; "seguimiento inteligente" que reubica elementos cuando el sitio cambia |
| Crawling | API tipo Scrapy con límites de concurrencia, reintentos, pausa/reanudación y respeto de robots.txt |
| Extras | Trae su propio servidor MCP y CLI |
| Madurez | ~100k estrellas, ~1,800 commits; mantenimiento activo |
| Advertencia | El propio proyecto se declara para fines educativos y de investigación, y pide respetar los términos de servicio y robots.txt |

**Comparación con JobSpy.** JobSpy es MIT y ya entrega vacantes normalizadas, pero en Panamá solo cubre Indeed (Glassdoor no). No sirve para portales locales. Scrapling no sabe nada de empleo, pero permite escribir un adaptador para cualquier portal y su parsing adaptativo reduce las roturas cuando el sitio cambia de HTML.

**Decisión: se incorpora, con alcance acotado.**

- El crawler usa un patrón de **adaptador por fuente**: JobSpy para Indeed Panamá y Scrapling para un portal local. Ambos entregan el mismo esquema de vacante normalizada, así el backend no sabe qué librería se usó.
- Solo el **`Fetcher` HTTP** de Scrapling y su **spider con robots.txt activado**. **No** se usan `StealthyFetcher`, evasión de anti-bots ni rotación de proxies. Si un portal bloquea el acceso o sus términos lo prohíben, se descarta como fuente. Esto evita también meter navegadores en el contenedor del crawler.
- **No** se usa el servidor MCP de Scrapling: Rumbo expone sus propias herramientas (`search_jobs`) para mantener un solo punto de control y de auditoría.
- La regla del PRD de **una sola fuente en la entrega** (L6) se mantiene. La prueba de la decisión **D1** compara Indeed Panamá (JobSpy) contra el portal local (Scrapling) con el mismo criterio: ≥ 20 vacantes reales de Panamá por corrida y términos de uso que permitan el acceso. La segunda fuente queda lista como trabajo futuro.

## 6. Decisiones de diseño

| Decisión | Justificación |
|---|---|
| Puntajes por reglas, IA solo para explicar | Resultados reproducibles y defendibles |
| Validación de citas en el backend | El 100 % de los hallazgos cita una línea real del CV (objetivo O2) |
| TypeScript en frontend, backend y MCP | Esquemas compartidos entre servicios |
| Crawler aislado en Python | Ahí están las librerías de scraping más maduras (Scrapling, JobSpy) |
| Adaptador por fuente | Cambiar o sumar un portal no toca el backend |
| Docker Compose local | Una sola orden levanta todo; sin dominio público en esta entrega |

## 7. Restricciones

- Un usuario local por instancia, sin registro.
- Una sola fuente de vacantes en la entrega del 16 de diciembre (D1).
- Presupuesto de IA de hasta USD 5 para desarrollo y demo.
- Rumbo **no postula** en nombre de la persona.

## Anexo F-01: Autenticación con Clerk y aislamiento multiusuario (2026-12-15)

Rumbo incorpora Clerk como servicio externo de identidad detrás de flags, sin cambiar el modo local por defecto. En la web, `@clerk/react` provee los componentes `<SignIn />` y `<SignUp />` y la sesión; en la API, `@clerk/backend` verifica el token Bearer con `verifyToken` antes de resolver el `userId`. Con `AUTH_ENABLED=false` y `VITE_AUTH_ENABLED=false`, la app sigue operando con el usuario local `LOCAL_USER_ID=local`, así que la regresión y la demo sin claves no cambian. Las claves (`CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `VITE_CLERK_PUBLISHABLE_KEY`) solo viven en el entorno local o en Compose, nunca versionadas.

El aislamiento es por fila: existe la tabla `user_profile` y una columna `user_id` en las tablas de datos de usuario (`cv_document`, `cv_version`, `ats_evaluation`, `finding`, `job_match`, `application`, `application_event`, `crawl_run` y `ai_call`), mientras la tabla `job` se mantiene compartida porque las vacantes no pertenecen a una persona. Cada consulta filtra por el `userId` resuelto, y `/api/v1/health` solo agrega el costo de IA del usuario resuelto, por lo que no filtra gasto ajeno. Hacia `apps/mcp`, la API firma la identidad con HMAC en el encabezado `X-Rumbo-User` usando `MCP_INTERNAL_SECRET`; el servidor MCP valida esa firma y los esquemas de las herramientas no reciben ningún `userId`, así el modelo nunca puede suplantar a otra persona. El servicio `mcp` sigue solo en la red `private` de Compose, sin puertos al host.
