# Revisión del plan, vuelta 1

Fecha: 2026-11-17. Rama: `feature/cache-components` (Next 16.4.6, flag apagado).
Revisado: `planning/requirements.md`, `spec.md`, `tasks.md`.
Skills cargadas con `Skill`: `next-cache-components-adoption` y `next-partial-prefetching-adoption`.
Doc consultada en `node_modules/next/dist/docs/01-app/`:
- `02-guides/`: `migrating-to-cache-components.md`, `preserving-ui-state.md`;
- `03-api-reference/03-file-conventions/`: `02-route-segment-config/{instant,prefetch}.md`, `not-found.md`;
- `03-api-reference/04-functions/`: `{next-root-params,connection,updateTag,revalidateTag,cacheLife}.md`;
- `03-api-reference/05-config/01-next-config-js/`: `{cacheComponents,partialPrefetching}.md`;
- `03-api-reference/06-cli/next.md` (`typegen`).

## 1. Resultado

**CON OBSERVACIONES.** La estructura está bien: las etapas y su orden, la cobertura de rutas, la auditoría de
precargas y la tabla de caché de legales. Pero hay **2 hallazgos bloqueantes**, y el plan no se puede aprobar hasta
corregirlos en la vuelta 2:
- el orden de la etapa 1 rompe `dev` antes de prender el flag;
- el plan no menciona la preservación de estado con `<Activity>` que trae `cacheComponents`. Con la forma actual de
  cerrar sesión, ese estado puede pasar de una cuenta a otra en el mismo navegador.

## 2. Verificación hecha (resumen)

### APIs nombradas en el plan, contra la doc instalada

Todas existen en esta versión y se usan como dice la doc:

| API | Dónde lo dice la doc |
|---|---|
| `cacheComponents` y `partialPrefetching` en el nivel superior | `cacheComponents.md` y `partialPrefetching.md` |
| `export const instant = false` (y que cubre la validación del esqueleto estático) | `instant.md` |
| `connection` de `next/server` | `connection.md` |
| `cacheLife('days')`: stale 5 min, revalidate 1 día, expire 1 semana | `cacheLife.md:145` |
| `updateTag`, solo en server actions | `updateTag.md:12` |
| `revalidateTag(tag, 'max')` y `{ expire: 0 }` | `revalidateTag.md:23-35` |
| `next/root-params` y `locale()` | `next-root-params.md` |
| `experimental.globalNotFound` | `not-found.md:62` |
| `export const prefetch = 'force-disabled'` | `prefetch.md:19` |
| Codemods `cache-components-instant-false` y `remove-partial-prefetch` | `migrating-to-cache-components.md:94`, `adopting-partial-prefetching.md:355` |
| `next typegen` | `next.md:176` |

Detalle de `next/root-params`: no funciona en server actions ni en route handlers ("Not supported in Server
Actions"). Por eso el respaldo de `resolveRequestLocale` es correcto y necesario.

### Codemod

- `find app -name page.tsx -o -name layout.tsx -o -name default.tsx` da **91** archivos, y ninguno es `"use client"`.
  Coincide con los ~91 del plan.
- En `app/` no hay `instant`, `prefetch`, `runtime`, `dynamicParams` ni `fetchCache` exportados.

### Precargas (punto 4 del coordinador)

- Mi propio `grep` de `\bprefetch\b|router\.prefetch`, fuera de `node_modules`, `.next`, `backup`, `agent-os` y
  `docs`, solo encuentra mocks de tests: `__tests__/helpers/render-with-intl.tsx:32` y
  `__tests__/features/stores/hooks/use-store-media-slot.test.tsx:45`.
- No hay wrappers que reenvíen `LinkProps`. `ComponentProps<typeof Link>` solo se usa para el tipo de `href`
  (`view-details-button.types.ts:10`, `not-found-state.types.ts:8`).
- La afirmación del plan es cierta. La skill de Partial Prefetching dice: *"If no Link resolves to `prefetch={true}`,
  say so and move on to step 4"*. Saltear la línea base `instant()` está permitido.
- Tampoco hay `prefetch={false}` para la tabla del paso 7.

### Cobertura

Las 81 páginas y los 10 layouts caen en alguna etapa (lo comparé contra `find app -name page.tsx`). `/_not-found`
queda cubierta por el opt-out del layout raíz en la etapa 1 y por `global-not-found` en la etapa 2.

### Seguridad de caché (punto 3 del coordinador)

**Única escritura de `legalContent`:** `features/legal/data/update-legal-content.data.ts:24`
(`prisma.legalContent.upsert`).
- La llama solo `publishLegalContentService`, y a ese servicio solo lo llama `publish-legal-content.action.ts:28`.
- El `grep` no encontró escrituras en `scripts/`, `prisma/` (salvo la migración que crea la tabla), `app/` ni `lib/`.
- `StoreLegalContent` es otro modelo y no entra en esta fila.

**`getLegalContentData` queda sin caché**, como dice el plan. Hoy se usa en:
- `publish-legal-content.service.ts:18`, para calcular la versión nueva;
- `get-legal-content.service.ts:16`, que a su vez usan:
  - `private-shell.tsx:21` (la compuerta de términos);
  - `accept-terms.action.ts:7`;
  - las páginas de términos, privacidad, cookies, `accept-terms`, `invite/[token]` y `(private)/legal`.

Ninguna fila de las etapas 1 y 2 cachea algo que lea sesión. `getCopyrightYear` no recibe nada ni lee nada de la
request.

### Proxy (punto 2 del coordinador)

- `proxy.ts:154` incluye `/`.
- El middleware de next-intl redirige `/` antes de llegar a `app/page.tsx` (`proxy.ts:114` devuelve la redirección).
  `app/page.tsx` ya es inalcanzable hoy, así que borrarlo es seguro (ver el hallazgo 5 sobre a qué idioma redirige).
- `/api/*` y `/auth/callback` quedan fuera del matcher. Son route handlers: no necesitan layout raíz, y la carpeta
  estática `app/auth/` le gana a `[locale]`.
- Ningún route handler ni servicio usa `next-intl/server` (`grep` en `app/api`, `app/auth`, `lib` y
  `features/*/services`): el respaldo para route handlers es teórico. Solo lo usan 8 acciones (`features/auth/actions/*`
  y `create-subscription-checkout.action.ts`).

## 3. Hallazgos

### 1. `bloqueante`: el `"use cache"` del año se escribe antes de prender el flag

**Dónde:** `tasks.md:35-52` (grupo A, "Cambios que andan con el flag apagado", tareas A3 a A5), `tasks.md:62` (C1:
commitear A y B antes del codemod) y `spec.md:296-301` (sección 9.1, paso 1).

**Qué está mal:**
- `"use cache"` y `cacheLife` solo existen con `cacheComponents` (`use-cache.md:27`).
- La skill lo dice explícito: *"If the app already uses "use cache", the pre-flag build errors with `please enable
  the feature flag cacheComponents`"*.
- Si se sigue el plan al pie de la letra, entre A5 y C2:
  - el `dev` del usuario deja de compilar `PublicShell`, o sea las 13 rutas públicas, el 404 y `/u/[username]`;
  - el commit de "A y B" que pide C1 no buildea.
- Eso contradice la regla de los requisitos: "ningún paso deja el flag prendido con la app rota en dev" (y tampoco
  apagado).
- No se arregla moviendo solo el `new Date()` al servidor sin caché: con el flag prendido, un `new Date()` en un
  Server Component también es sync-IO.

**Qué propongo:**
- Dejar en A solo lo que de verdad anda sin el flag:
  - A1 (`Suspense` en `email-confirmed`);
  - A2 (las 3 `revalidate`);
  - A6 (`connection()`);
  - y, si se quiere, A4 (el pie recibe `year` por prop).
- Pasar A3 y A5 (la función con `"use cache"` y quién la llama) al grupo C, **en el mismo guardado que C2**. Orden:
  1. codemod;
  2. `get-copyright-year.ts`, `PublicShell` y `u/layout` junto con `next.config.ts`.
- Otra opción: en A, `getCopyrightYear` sin directiva (devuelve el año), y en C2 se le agregan `"use cache"` y
  `cacheLife` en el mismo cambio que el flag.
- Corregir la sección 9.1 del spec en consecuencia.

### 2. `bloqueante` (seguridad): `<Activity>` conserva estado entre cuentas, y el plan dice "nada visible cambiado"

**Dónde:**
- `spec.md:17-20` y `spec.md:294` (9.1, "flag prendido sin cambiar lo visible");
- la tabla "Etapa 1" de `spec.md:244-256`;
- `tasks.md:29-31`.

**Qué está mal:**
- Con `cacheComponents: true`, Next deja de desmontar las rutas al navegar: las oculta con `<Activity>` y conserva
  hasta 3 (`cacheComponents.md`, "Navigation with Activity"; `preserving-ui-state.md`;
  `migrating-to-cache-components.md:982`, "UI state preservation").
- Eso **cambia lo visible**: dropdowns y popovers que quedan abiertos al volver, borradores de formularios, mensajes
  de `useActionState` y diálogos con efectos de inicio que no se repiten.
- Lo más grave está en `preserving-ui-state.md:253` ("State and authentication"): el estado local sobrevive a un
  cambio de usuario si la navegación es del cliente. En Lanzate:
  - el cierre de sesión navega con `router.push`: `features/layout/components/user-avatar-menu.tsx:71` y
    `features/storefront/components/storefront-account-menu.tsx:44`;
  - el inicio de sesión con contraseña termina en un `redirect()` de server action, que también es navegación del
    cliente (`handle-login.action.ts:139`).
- Resultado: en un equipo compartido (caja o POS con empleados que se turnan), lo que dejó el usuario A en una ruta
  conservada puede aparecerle a B en la misma pestaña. Por ejemplo, el estado de `/new-sale` o un formulario a medio
  llenar.
- Encaja con la regla del estándar ("muestra datos de una cuenta en otra").

**Qué propongo:**
1. Agregar al spec una sección "Activity" con lo que cambia y cómo se trata.
2. En la etapa 1, que el cierre de sesión haga una recarga completa (`window.location.assign(...)`, la receta de la
   doc).
   - Archivos: `user-avatar-menu.tsx` (zona compartida) y `features/dashboard/components/logout-button.tsx`, si se
     usa (hoy no navega).
   - `storefront-account-menu.tsx` es de la tienda pública: necesita el OK del usuario (ver pregunta 1).
3. Sumar a la tabla de la etapa 1 una verificación de Activity:
   - abrir un menú o diálogo, navegar y volver atrás;
   - empezar una venta en `/new-sale`, salir, volver;
   - cerrar sesión y entrar con otra cuenta en la misma pestaña (solo si el usuario tiene una segunda cuenta de
     prueba; si no, dejarlo como paso manual del usuario).
4. Que las etapas 3 a 13 revisen dropdowns y diálogos con la receta de `useLayoutEffect` cuando aparezcan.

### 3. `importante`: la precarga parcial no se puede verificar en `dev` y el PR 1 la publica

**Dónde:** `tasks.md:94-95` (criterio de la etapa 1: "`loading.tsx` apareciendo al instante"), `spec.md:172-174`
(5.3) y `spec.md:383` (riesgo 2).

**Qué está mal:**
- `instant.md`: "Next.js does not perform prefetches in development". La skill de Partial Prefetching (paso 6) pide
  confirmar en una corrida de producción.
- La verificación de la etapa 1 en `dev` solo prueba que nada se rompe, no que la navegación del panel sigue siendo
  instantánea.
- El plan deja la medición real para el paso C, **después de 13 PRs**, pero el flag llega a `dev`/producción con el
  PR 1.

**Qué propongo:** en la etapa 1, antes del PR:
- `next build` + `next start` en el worktree (puerto 3101) con los `.env` que copie el usuario;
- recorrer panel → tiendas → productos → orden → POS mirando las precargas `_rsc` en la red;
- compararlo con la misma corrida con `partialPrefetching: false`.

Si se nota una regresión, se aplica la mitigación que ya prevé el riesgo 2.

### 4. `menor`: la fila de contenido legal no nombra a todos los lectores que tienen que seguir sin caché

**Dónde:** `spec.md:124` y `spec.md:134-137`.

**Qué está mal:** la trampa está bien detectada, pero solo nombra la publicación y la compuerta. También leen
`legalContent`:
- `accept-terms.action.ts:7`, que guarda la versión aceptada: si leyera una versión cacheada, podría registrar una
  aceptación vieja;
- `(private)/legal/page.tsx:12`, el editor: después de publicar tiene que mostrar lo nuevo;
- `invite/[token]/page.tsx:19`;
- `(legal)/accept-terms/page.tsx:12`.

**Qué propongo:**
- En la fila, decir explícitamente que la lectura cacheada **solo** la usan términos, privacidad y cookies.
- Decir que el resto sigue con `getLegalContentService` sin caché.
- Decir que `publish-legal-content.action.ts` mantiene su `revalidatePath('/', 'layout')` además del `updateTag`.

### 5. `menor`: `/` no siempre redirige a `/es`

**Dónde:** `tasks.md:123` (B3), `spec.md:267` y `spec.md:371`.

**Qué está mal:**
- `i18n/routing.ts` no apaga `localeDetection`, que en next-intl viene prendido
  (`node_modules/next-intl/.../resolveLocale.js:48`).
- Entonces `/` redirige según la cookie `NEXT_LOCALE` o `Accept-Language`: un navegador en inglés va a `/en`.
- **Hoy ya pasa lo mismo**, porque el proxy redirige antes que `app/page.tsx`, así que borrar el archivo no cambia
  nada. El problema es solo el criterio de verificación, que va a fallar en falso.

**Qué propongo:**
- Corregir la fila a "`/` redirige a `/es`, o al idioma detectado (cookie o `Accept-Language`)".
- Sumar a la tabla de la etapa 2:
  - `/api/no-existe` → `global-not-found`;
  - `/auth/callback` sigue resolviendo como route handler. Basta confirmarlo leyendo el código o con el build: no
    dispararlo con un `code` real.

### 6. `menor`: en el layout raíz, mejor `locale()` de `next/root-params` que `await params`

**Dónde:** `spec.md:340` ("`await params` … o `locale()` de `next/root-params`").

**Qué está mal:**
- Con Partial Prefetching prendido, leer `params` fuera de `<Suspense>` es el patrón que dispara
  `instant-shell-url-data` (skill de Partial Prefetching, paso 5; `migrating-to-cache-components.md:646`).
- `next-root-params.md` muestra justamente `<html lang={await lang()}>` en el layout raíz.

**Qué propongo:**
- Fijar `locale()` de `next/root-params` en el cuerpo del layout (B1).
- Dejar `params` solo en `generateMetadata`, o pasarlo también a `locale()`.

### 7. `menor`: detalles de `global-not-found`

**Dónde:** `tasks.md:132` (C4) y `spec.md:368-369`.

**Qué está mal:**
- `not-found.md` aclara que `global-not-found` se salta los layouts y que el tema hay que aplicarlo adentro del
  archivo. Hoy el tema lo pone `ThemeProvider`.
- `next.config.ts:18-22` ya tiene un objeto `experimental` con `serverActions`.

**Qué propongo:** indicar que:
- `globalNotFound: true` va **dentro** del `experimental` existente;
- el archivo fija un tema (como `global-error.tsx`, con estilos propios) y un `metadata.title`.

### 8. `menor`: con `cacheLife('days')`, el año puede quedar viejo hasta un día

**Dónde:** `spec.md:123`.

**Qué está mal:**
- Con `revalidate` de 1 día, el 1 de enero el pie puede mostrar el año anterior durante hasta ~1 día.
- `expire` de 1 semana: si no hay visitas, la primera puede servir el valor viejo mientras revalida.

**Qué propongo:** aceptarlo y anotarlo, o usar `'hours'`. Es una decisión de criterio menor; no la elevo al usuario.

### 9. `menor`: comando del codemod

**Dónde:** `tasks.md:63` y `spec.md:324`.

**Qué está mal:** el plan usa `@next/codemod@latest`, como la skill, pero la doc instalada lo muestra con `@canary`
(`migrating-to-cache-components.md:94`).

**Qué propongo:** si `@latest` responde que no conoce la transformación, usar `@canary`. Si devuelve `0 ok`, revisar
la ruta y no seguir.

### 10. `menor`: las URLs inexistentes de la tienda pública caen en el 404 de Lanzate

**Dónde:** `spec.md:363-366`.

**Qué está mal:**
- `sub.lanzate.app/es/foo` se reescribe a `/es/s/sub/foo`. Ninguna ruta de `s/[subdomain]` la toma, así que la toma
  `app/[locale]/[...rest]`, que muestra el 404 con el shell público o privado de Lanzate.
- Hoy pasa lo mismo con `app/not-found.tsx`, así que no es una regresión.

**Qué propongo:** anotarlo en el spec como comportamiento conocido y que el verificador lo vea en la etapa 2. Un 404
propio de la tienda queda para la etapa 13.

### Lo que está bien y no requiere cambios

- **Etapa 1, punto 1 del coordinador:**
  - las 4 configuraciones de segmento siguen `migrating-to-cache-components.md` (`force-dynamic`: quitar; `revalidate`
    sin `use cache` previo: quitar, con la decisión ❓2a);
  - `connection()` en las 4 legales es la receta correcta para destrabar sync-IO, y lleva el TODO de la skill;
  - `EmailConfirmedHandler` en `<Suspense>` es correcto;
  - el opt-out del layout raíz cubre `/_not-found`;
  - con el hallazgo 1 corregido, el plan deja `dev` y el build en verde según lo que mide el dimensionado. El
    imprevisto del header en `/invite/[token]` ya tiene receta (D1).
- **Etapa 2:**
  - la reestructura sigue la doc: `global-not-found` está pensado justo para un layout raíz con segmento dinámico;
  - el orden explícito → `root-params` → header → valor por defecto es correcto, porque `root-params` lanza en
    acciones;
  - `LocaleProviders` ya recibe `locale` como prop, pero `app/[locale]/layout.tsx:73` no se lo pasa: B1 lo corrige;
  - el `NextIntlClientProvider` de servidor no inventa `now` (`NextIntlClientProviderServer.js`), así que no hay
    `new Date()` escondido.
- **Zonas:** las secciones 7 y 3 listan los archivos compartidos, los de Arturo y los de la tienda pública de las
  etapas 1 y 2, y respetan ❓2a. Si se adopta el hallazgo 2, sumar `user-avatar-menu.tsx` (compartido) y, con OK,
  `storefront-account-menu.tsx` (tienda pública).
- **Tamaño:** las etapas 1 y 2 entran en una sesión cada una. Las 3 a 13 se detallan con su propia vuelta corta antes
  de implementarse, que es razonable porque dependen de lo que dejen las anteriores.
- **Verificabilidad:** las etapas 1 y 2 tienen tabla de navegador y build. Las 3 a 13 la definen al detallarse.

## 4. Preguntas para el usuario

1. **Cierre de sesión con Cache Components (hallazgo 2).** Al prender el flag, las páginas visitadas quedan ocultas
   con su estado. Si alguien cierra sesión y otra persona entra en la misma pestaña, puede ver lo que quedó a medio
   hacer.
   - a) En el PR 1, hacer que cerrar sesión recargue la página completa: en el panel y también en el menú de la tienda
     pública (toca la tienda pública solo en ese botón). **(Recomendada)**
   - b) Lo mismo pero solo en el panel; la tienda pública, en la etapa 13.
   - c) No cambiar nada y probarlo a mano antes de decidir.

## 5. Archivos tocados

- `agent-os/specs/2026-11-17-cache-components/reviews/plan-review-1.md` (nuevo).
