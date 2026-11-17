# Revisión del plan, vuelta 3

Fecha: 2026-11-17. Rama: `feature/cache-components` (Next 16.4.6, flag apagado).

**Qué revisé:**
- `planning/requirements.md`, `spec.md` (con la sección 14, "Revisión 2"), `tasks.md`, `reviews/plan-review-1.md` y
  `plan-review-2.md`.
- La skill `next-cache-components-adoption`, cargada con `Skill`.
- La doc de `node_modules/next/dist/docs/`: busqué con `grep` cada API del plan y releí
  `preserving-ui-state.md` ("State and authentication", `:253-257`).
- El código de los caminos de ❓9 y ❓10, `actionWrapper`, `formatSuccess`, los tipos de `ServerResponse`, los helpers
  de `__tests__/helpers/`, `scripts/run-unit-tests.ts`, `__tests__/setup.ts` y `next-intl`
  (`createSharedNavigationFns.js`).

## 1. Resultado

**CON OBSERVACIONES.**
- Los 7 hallazgos de la vuelta 2 están resueltos como dice la sección 14.
- Ninguna ❓ quedó abierta. No encontré problemas de seguridad de caché ni APIs inventadas.
- El cambio de ❓10 es compatible con el código: nada más depende del `redirect()` de la acción.
- Quedan **dos hallazgos importantes**, los dos sobre tests que podrían escribir en la base de producción, y dos
  menores. Son cambios de texto en el plan. No hacen falta decisiones del usuario.
- Con esas correcciones, el plan se puede aprobar.

## 2. Verificación hecha

### 2.1 Hallazgos de la vuelta 2 (sección 14 del spec)

| # | Estado | Dónde lo comprobé |
|---|---|---|
| 1 (❓9) | Resuelto | `spec.md:43` (fila 9); 6.2 `:281-294`; mapa de la etapa 1 `:97`; sección 8 `:394-405`; `tasks.md:62-77` (A6); tests `tasks.md:167-171` y `spec.md:538-546`. Contra el código: `storefront-mobile-menu.tsx:36-43` usa `useRouter` de `next/navigation` y `isPending`. `AccountRemovedHandler.tsx:33,41` y `danger-zone-container.tsx:50,68-69` usan `useRouter` de `@/i18n/navigation` y tienen `[router]` en las dependencias. El plan cubre los tres |
| 2 (❓10) | Resuelto | `spec.md:44`, 6.2 `:298-323`, `tasks.md:78-87` (A7). Ver 2.3 |
| 3 | Resuelto | `spec.md:452-457`, riesgos `:701`, `tasks.md:124-126` (E2) |
| 4 | Resuelto | `spec.md:585-596` (10.1, pasos 4-6), `:439-441`; `tasks.md:107-118` (D1-D4). El parche se buildea primero en el worktree, los arreglos entran como cambios del grupo A y el parche llega al checkout del usuario recién con el build en verde |
| 5 | Resuelto | Prueba manual de 8 pasos, `spec.md:476-505`, y criterio de hecha `tasks.md:187-197`. El formato de `?redirect=` del paso 6 coincide con `my-orders/page.tsx:33` (`/${locale}/login?redirect=/profile/my-orders`) y con `invite/[token]/page.tsx:65` |
| 6 | Resuelto | `spec.md:328-337` |
| 7 | Resuelto | `tasks.md:28-31`: 6 a 8 h, y el grupo F en otra sentada antes del PR |

### 2.2 APIs contra la doc instalada (`grep` en `node_modules/next/dist/docs/`)

| API | Archivos de la doc |
|---|---|
| `cache-components-instant-false` | 2 |
| `bfcacheId` | 2 |
| `globalNotFound` | 1 |
| `from 'next/root-params'` | 2 |
| `updateTag(` | 15 |
| `cacheLife('hours')` | 10 |
| `await connection()` | 11 |
| `partialPrefetching: true` | 14 |

`window.location` para cerrar sesión es la receta de `preserving-ui-state.md:257`. `getPathname` es de `next-intl`
(`i18n/navigation.ts:7`), no de Next.

Ninguna API inventada ni de otra versión.

### 2.3 ❓10 contra el código (punto 3 del coordinador)

**Quién llama a la acción:**
- solo `features/auth/components/LoginForm.tsx:85`;
- el barril `features/auth/actions/index.ts:8` la reexporta, y nadie la importa desde ahí;
- `<LoginForm>` se renderiza solo en `app/[locale]/(public)/login/page.tsx:109`.

**Tests existentes que llaman a `handleLoginAction`:** ninguno depende del `redirect()`.

| Test | Qué comprueba | Afectado |
|---|---|---|
| `__tests__/features/auth/login-flow.test.ts:64-102` | Errores de validación y forma de la respuesta | No |
| `actions.dbtest.ts:109-125`, `activity-log-auth-actions.dbtest.ts`, `workflows/login-flow.integration.dbtest.tsx` | Errores y forma de la respuesta. La tolerancia a `NEXT_REDIRECT` de `actions.dbtest.ts:131-143` es del **logout** | No |
| `login-form.integration.test.tsx` | Mockea la acción | No se corre |

**`actionWrapper` y `formatSuccess`:**
- `actionWrapper` (`action-wrapper.ts:59`) relanza los errores de redirect. Sin `redirect()`, la acción simplemente
  devuelve su resultado.
- `formatSuccess<T>` (`format-response.ts:74`) infiere el payload nuevo `{ user, session, claimRedirect }`.
- `ServerResponse<T>.payload` es `T | null` (`action-wrapper.types.ts`), así que `result.payload?.claimRedirect`
  tipa bien.
- `formAction` de `Form` es `(data) => Promise<ServerResponse<unknown>>` (`features/global/types/form.ts:157`), así
  que el `handleLogin` de `LoginForm` sigue siendo compatible.

**`getPathname`:**
- Sin `AppConfig` aumentado, `Locale` de `use-intl` es `string`, así que el `locale` que `LoginForm` saca de
  `usePathname()` compila.
- Con un `href` de texto, `getPathname` conserva la query (`createSharedNavigationFns.js:74-86`).
- El `useRouter().push` de `@/i18n/navigation` que usa `Form.tsx:147` arma la URL con el mismo `getPathname`
  (`react-client/createNavigation.js:40`). El destino es el mismo que hoy.

**Otras referencias:** `docs/account-create.md` no menciona el `redirect()`, así que no hay documentación que
actualizar por esto.

### 2.4 Lo que el planner agregó por su cuenta (punto 2 del coordinador)

- **Quitar los mocks de `next-intl` y `@/i18n/navigation` de `login-form.test.tsx`:** es correcto.
  - `AGENTS.md` lo prohíbe ("Do not mock `next-intl`, `nuqs` or `@/i18n/navigation`").
  - `render-with-intl` ya da lo necesario: `pathname` (`render-with-intl.tsx:38-39`), el `AppRouterContext` que
    usa el `useRouter` real de next-intl, y los mensajes reales en `es`.
  - Detalles que faltan: hallazgo 3.
- **Mock de `sonner` que llame a `success`:** es necesario. `Form.tsx` navega dentro del `success` de
  `toast.promise`, y el mock actual (`login-form.test.tsx:39`) lo descarta.
- **Test de la acción sin base o como `*.dbtest.ts`:** la idea es correcta, pero la lista de mocks está incompleta, y
  el respaldo `*.dbtest.ts` no aísla Supabase Auth. Ver hallazgo 2.
- **Ningún test planificado es `*.integration.test.ts`:** se nombran `login-form.test.tsx`, los tests nuevos de
  componentes (unitarios) y, como respaldo, un `*.dbtest.ts`. `tasks.md:172` y `spec.md:547` excluyen
  expresamente `login-form.integration.test.tsx`.

### 2.5 Seguridad de caché (sección 3 del estándar)

- **Funciones cacheadas:** en las etapas 1 y 2 solo se cachea `getCopyrightYear()`, que no recibe argumentos ni lee
  la request. `landing-footer.tsx:46` sigue siendo el único `new Date()` que corrige.
- **Clave:** ningún dato privado se cachea. La lista "Lo que no se cachea" (`spec.md:156-160`) sigue completa.
- **Invalidación:** repetí el `grep` de escrituras de `legalContent`. La única sigue siendo
  `features/legal/data/update-legal-content.data.ts:24` (`upsert`), y está en la tabla. Las filas de las etapas 3 y
  13 siguen siendo candidatas, con el relevamiento pendiente escrito.
- **Activity entre cuentas:**
  - hay recarga completa en los cinco cierres de sesión y en el login con contraseña;
  - el riesgo residual de apretar "atrás" antes de entrar está escrito (`spec.md:339-343`) y se observa en el paso
    7 de la prueba manual.

Ningún hallazgo.

### 2.6 Coherencia, cobertura, zonas y tamaño

- **`requirements.md`:** las ❓1 a ❓10 tienen todas su ✅ (`:170-215`). `spec.md:725-727` dice "Ninguna".
- **Referencias cruzadas:** coinciden: A6/A7 ↔ 6.2, D1-D4 ↔ 10.1, E2 ↔ 9.2, E3 (pasos 1 a 8) ↔ 9.2, criterio de
  hecha ↔ prueba manual. Hay un detalle en el hallazgo 4.
- **Cobertura:** sin cambios. Las 81 páginas y los 10 layouts tienen etapa.
- **Zonas:**
  - la sección 8 lista los archivos de Arturo (incluidos los cuatro de ❓9 y ❓10, con el aviso) y los dos de la
    tienda pública con su OK;
  - `Form.tsx` queda expresamente sin tocar. Es el único formulario que se ve afectado: `<LoginForm>` tiene un solo
    consumidor, y los otros tres `successRedirect` (`SignupForm`, `PasswordResetRequestForm`, `PasswordResetForm`)
    no cambian.
- **Etapa 1 ejecutable por `next-implementer`:**
  - cada tarea nombra archivo, cambio y orden;
  - el grupo A anda con el flag apagado;
  - el parche se prueba en el worktree antes de llegar al checkout del usuario;
  - hay una salida de seguridad (`git apply -R`).
- **Tamaño:** de 6 a 8 h en dos sentadas. A-E se puede revisar y probar a mano en una sesión.

## 3. Hallazgos

### 1. `importante` (base de producción): el plan manda a correr `bun run test` completo

**Dónde:** `tasks.md:18` (criterio común: "`bun run test` en verde") y `spec.md:560` ("`bun run test` completo").

**Qué está mal:**
- `scripts/run-unit-tests.ts:21` toma `**/*.test.{ts,tsx}` y no excluye `*.integration.test.*`.
- Hay 43 de esos archivos, y 38 importan `prisma`. Por ejemplo,
  `__tests__/features/storefront/storefront-availability.integration.test.ts:48-50` hace `deleteMany`.
- `__tests__/setup.ts` no los aísla: usan la base de `.env`, que es la de producción.
- La sección 4 del estándar de features dice "Nunca corras un `*.integration.test.ts`, ni de forma directa ni por un
  filtro". Los verificadores anteriores corrieron siempre filtros, listando antes los archivos.
- Tal como está escrito, el verificador de esta etapa correría esos archivos contra producción.

**Qué propongo** (en las dos líneas, y en el criterio común de todas las etapas):
- reemplazar "`bun run test` completo/en verde" por: listar con el `bun -e` del estándar los archivos que toma el
  filtro, confirmar que ninguno es `.integration.`, y correr `bun run test <filtros de la etapa>`;
- para la etapa 1, los filtros cubren los tests tocados o nuevos: `login-form.test`, `email-confirmed-handler`, el
  pie, los tres menús, `AccountRemovedHandler`, `danger-zone` y la acción de login;
- ojo con el filtro `auth`: toma `login-form.integration.test.tsx` y tres `workflows/*.integration.test.tsx`. Ahí
  conviene correr los archivos uno por uno con `bun test <archivo>`.

### 2. `importante` (base de producción): el test de `handle-login.action.ts` necesita más mocks, y el respaldo `*.dbtest.ts` no aísla

**Dónde:** `spec.md:554-557` y `tasks.md:176-177`.

**Qué está mal:**
- **`fireLog` no está mockeado.** La lista nombra el cliente de Supabase, `ensureDbUserService` y
  `countClaimableOrdersByEmailData`. Falta `fireLog` (`features/global/utils/fire-log.ts`), que llama a
  `insertActivityLog` con Prisma. Sin mock, un test "sin base" intenta escribir en `activity_log` de **producción**.
- **`revalidatePath` falla fuera de una request.** Lanza `Invariant: static generation store missing`
  (`node_modules/next/dist/server/web/spec-extension/revalidate.js:102-103`). `actionWrapper` lo convierte en una
  respuesta de error, así que el test fallaría sin un mock de `next/cache`.
- **`ensureDbUserService` viene de un barril** (`features/auth/services/index.ts`). `AGENTS.md` pide
  `mockBarrelExports` para mockear barriles.
- **El respaldo `*.dbtest.ts` no aísla la autenticación.** `TEST_DATABASE_URL` aísla Prisma, pero
  `signInWithPassword` iría al proyecto real de Supabase (`@/lib/supabase/server` usa las variables públicas de
  `.env`). El test unitario con mocks es claramente posible, porque todas las dependencias se pueden reemplazar.

**Qué propongo:**
- dejar el test **firme como unitario** (`__tests__/features/auth/…test.ts`) y quitar el respaldo `*.dbtest.ts`;
- mocks:
  - `@/lib/supabase/server` (`createClient` con `auth.signInWithPassword` falso);
  - `@/features/auth/services` con `mockBarrelExports(..., { ensureDbUserService })`;
  - `@/features/storefront/orders/data/count-claimable-orders-by-email.data`;
  - `@/features/global/utils/fire-log`;
  - `next/cache` (`revalidatePath`);
- casos:
  - con `count > 0`, devuelve `payload.claimRedirect === '/es/profile/my-orders/claim'` (y con `?redirect=`
    codificado si se pasa `redirectTo`) y no lanza;
  - con `count = 0`, `claimRedirect: null`.

### 3. `menor`: detalles para que `login-form.test.tsx` y los tests de componentes anden

**Dónde:** `spec.md:547-553`, `tasks.md:165-175` y `__tests__/features/auth/components/login-form.test.tsx:76,102`.

**Qué está mal y qué propongo:**
- **Textos reales.** Al quitar el mock de `next-intl`, los dos tests de hoy buscan claves como texto
  (`'auth.login.resendConfirmation.button'`).
  - Con los mensajes reales, el primero pasa siempre, sin probar nada (busca algo que nunca está), y el segundo
    falla.
  - Hay que cambiarlos al texto en español de `messages/es.json`, por ejemplo con `getByRole('button', { name })`.
- **`window.location.assign`.** Los seis tests que lo esperan tienen que reemplazarlo con
  `spyOn(window.location, 'assign').mockImplementation(() => {})` y restaurarlo después.
  - Lo probé con un test temporal que ya borré: funciona con el `Window` de happy-dom de `__tests__/setup.ts`.
  - Sin el mock, happy-dom puede intentar navegar a `http://localhost:3000/...`, que es el dev server del usuario.
- **Mocks de barriles.** Los menús importan `handleLogoutAction` desde el barril `@/features/auth/actions`, y
  `danger-zone-container` importa `getCurrentUserAction` desde el mismo barril. Se mockean con
  `mockBarrelExports`.

### 4. `menor`: referencia cruzada

**Dónde:** `spec.md:439`.

**Qué está mal:** dice "(10.1, paso 3)", pero el build en el worktree es el paso 4 de 10.1 (`:585`).

**Qué propongo:** cambiarlo a "paso 4".

## 4. Preguntas para el usuario

Ninguna. Los cuatro hallazgos son cambios de texto en `spec.md` y `tasks.md`, y se resuelven leyendo el código.

## 5. Archivos tocados

- `agent-os/specs/2026-11-17-cache-components/reviews/plan-review-3.md` (nuevo).
- Para comprobar el hallazgo 3, creé un test temporal (`__tests__/zz-tmp-loc-review.test.ts`), lo corrí con
  `bun test` (no toca la base) y lo borré. No quedó ningún otro cambio en el árbol.
