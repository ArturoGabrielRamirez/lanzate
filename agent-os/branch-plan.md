# Branch Plan: lo que sigue abierto

Documento vivo. Actualizar al abrir o cerrar una rama. **Última revisión completa: 2026-12-08** (todo lo marcado "verificado" se comprobó contra el código ese día).

El historial de ramas cerradas, los detalles de diseño viejos y las tablas de deuda ya resueltas están en [`branch-history.md`](branch-history.md). Las filas que ahí figuran "Pendiente" pueden estar resueltas: la lista vigente es esta.

## Dónde vive cada cosa (un pendiente, un solo lugar)

| Qué | Dónde |
|---|---|
| Refactor de UI y componentes globales (catálogo, historial, pendientes de UI) | [`refactor-log.md`](refactor-log.md), sección 6 "Lo que viene" |
| Hoja de ruta al lanzamiento (R-01 a R-66, fases, decisiones) | [`audits/launch-roadmap-2026-11.md`](audits/launch-roadmap-2026-11.md) |
| Tareas de una feature en curso | `specs/<carpeta>/tasks.md` |
| Hallazgos de cada auditoría | su archivo en [`audits/`](audits/) |
| Todo lo demás que falta: **este archivo** | secciones de abajo |

## Estado actual (2026-12-08)

- Versión: **v0.114.3**.
- **Offline y PWA** (`specs/2026-12-05-offline-pwa-compliance`, rama `feature/offline-compliance`): código de las etapas 1 a 7 y de `DELETE_DOCS` hecho y commiteado; auditoría en [`audits/offline-pwa.md`](audits/offline-pwa.md). **Abierto:** pruebas manuales de las etapas 5 y 7 y de `DELETE_DOCS`, la matriz de dispositivos (iPhone, Safari, Firefox) y avisar a Arturo antes del merge (ver fila 19).
- **Carga rápida del POS** (`specs/2026-12-01-pos-new-sale-fast-load`): implementada el 2026-12-04. **No mergear sin la prueba manual** en una tienda con turno "Obligatorio" (con y sin turno) y con un empleado sin permiso. Avisar a Horacio (toca el turno de caja).
- **Cajas** (`specs/2026-11-10-cajas`): 168 de 169 tareas hechas; queda aplicar la migración a la base de pruebas.

## Abierto

Prioridad: **A** alta, **M** media, **B** baja. "Con Horacio" = zona suya o decisión compartida.

| # | Qué | P | Con quién | Verificado |
|---|---|---|---|---|
| 1 | **Seguridad:** `features/activity-log/actions/get-activity-logs.action.ts` solo exige sesión y filtra por el `storeId` que manda el cliente. Falta `requireStoreAccessForAction(storeId, userId, 'can_view_reports')`, `stripUnknown` y tope de `pageSize` en 100, cuidando el alcance por usuario de la pestaña de actividad del perfil. Rama propia desde `dev` (`activity-log-authz`) | A | Arturo | Sí |
| 2 | **Base de pruebas:** hay 87 `*.dbtest.ts` y 43 `*.integration.test.ts` que no corren (pagos, stock, órdenes, reembolsos, MP, límites por plan). Armar una base Postgres aparte y correr `TEST_DATABASE_URL=… bun run test:db`. Pasos en [`test-database.md`](test-database.md). Es R-02; desbloquea borrar la columna sin uso de Configuración | A | Ambos | Sí |
| 3 | **Cron de `revalidate-campaigns`** sin instalar: no está en `vercel.json` y el `cron.job` del Supabase conectado solo tiene `process-pending-deletions`. Sin él, la tienda no regenera sus páginas cuando una campaña empieza o termina. Ver `docs/webhooks-and-crons.md` §3 | M | Horacio | Sí |
| 4 | **Medios de pago:** el índice `(branch_id, method, custom_key)` no protege los métodos estándar porque `custom_key` admite NULL. Falta un índice único parcial `WHERE custom_key IS NULL` | M | Horacio | Sí |
| 5 | **Stock explícito al editar:** el camino `set-explicit` de `update-full-product.data.ts` (línea ~313) hace `upsert` en el `branchId` que manda quien llama, sin validar que la sucursal esté abierta ni sea de la tienda. El de crear ya se arregló (2026-11-09). Ningún formulario manda `inventory`, así que hoy es código inalcanzable: lo más simple es **borrar el camino** (R-20, H6) en vez de validarlo | B | Arturo | Sí |
| 6 | **"Recuperar contraseña"** no conserva la vuelta a la tienda: ni `handle-reset-password-request.action.ts` (`redirectTo` lleva solo el idioma), ni `/reset-password`, ni `/auth/confirm`, ni el formulario conocen `redirect`; al terminar siempre va a `/login`. El spec `2026-11-29-login-redirect-param` (etapa 1, v0.113.1) arregló el login, no este camino | M | Arturo | Sí |
| 7 | **`matcher` de `proxy.ts`:** `.*\.(?:svg\|png\|jpg\|jpeg\|gif\|webp)$` va en un string de comillas simples y el `\.` queda como punto sin escapar (línea 164): cualquier camino que *termine* en esas letras queda fuera del proxy. Arreglo con test (`__tests__/features/auth/store-session/proxy-matcher.test.ts`) | B | Horacio | Sí |
| 8 | **Limpieza del schema:** `QUOTE` (enum, `quoteExpiresAt`, comentarios del POS), `validateFulfillmentSubStatus` exportado sin uso, `isOnSale` | B | Ambos | Sí |
| 9 | **Empleados:** al dar de baja no se invalida la sesión de Supabase; `'Alguien'` hardcodeado en `EMPLOYEE_UNKNOWN_NAME_FALLBACK`; sin reasignación ni aviso de las órdenes del empleado dado de baja | B | Arturo | Sí |
| 10 | **Vencimientos:** `variantId` opcional en `createBatchSchema` (línea 22 de `product-expiry.schema.ts`); `isOwnerOrAdmin` es solo el dueño más un permiso, renombrar; `get-nearest-expiry-batch.action.ts` usa Prisma directo; la página vieja `products/expiry` sigue existiendo (redirigir o borrar) | B | Arturo | Sí |
| 11 | **Órdenes:** `createOrderRefundAction` no usa esquema Yup (el monto se valida en el service con constantes de mensaje, no en inglés inline como decía la auditoría); `getStoreOrdersAction` pasa los filtros sin validar y sin tope de `pageSize`; órdenes de ex-empleados sin indicador visual. Lo único con efecto real es el tope de `pageSize` (una línea) | B | Arturo | Sí |
| 12 | **Varios:** 10 usos de `StoreComingSoon`; 2 TODOs de orden por precio y por stock en `get-products.data.ts`; balance de MP sin aviso de error (`mp-account-balance-fetcher.tsx`); contenido de la guía y mensajes de Navi hardcodeados en español | B | Arturo | Sí |
| 13 | **Hoja de ruta:** sin CI en GitHub (no hay `.github/workflows`), 494 ramas remotas sin limpiar, secretos de producción por cargar (`MP_WEBHOOK_SECRET`, `CRON_SECRET`, `MP_RECONCILE_SECRET`, `ORDER_IP_HASH_SECRET`; sin `MP_WEBHOOK_SECRET` no se acredita ningún pago online) | A | Ambos | CI y ramas: sí; secretos: no |
| 14 | **Pruebas manuales sin registro:** las 697 filas de `audits/pos-manual-test-plan.md` y las más de 1.500 de `audits/pos-test-matrix/` no tienen resultado anotado. Hasta que se ejecuten, varios puntos de ventas y del POS quedan en "Review" | M | Ambos | Sí |
| 15 | **Auditoría de convenciones** (`refactor/conventions-audit`): 63 servicios importan Prisma directo en vez de usar `*.data.ts`; `Prisma.TransactionClient` en 50 archivos y el alias `PrismaTransactionClient` en 113; sin regla de ESLint para Prisma en `services/`. Se hace al final, después de cajas y del lanzamiento; el alcance lo definen Arturo y Horacio al empezar | M | Con Horacio | Sí |
| 16 | **Configuración, restos de la reorganización:** columna `store_checkout_settings.default_fulfillment_type` sin uso, nombres `Store.isEnabled` desfasados ("equipo en pausa"), desfasaje de permisos D13, código muerto `store-disabled-screen.tsx`. Detalle en `refactor-log.md` §6 | B | Con Arturo | Sí |
| 17 | **Tono de los mails** de bienvenida e invitación (`WelcomeEmail.tsx` conserva el texto original): más calidez, sin guiones largos; revisar de paso confirmación de cuenta, invitación y cierre de caja. Al final, después del lanzamiento | B | Solo Arturo | Sí |
| 18 | **Traspaso de sesión a las tiendas.** Hechos y mergeados: S1 (pantalla «Continuar como…», #582, v0.111.14), S3, S4 y S5 (cambiar la contraseña cierra las otras sesiones, #585, v0.112.1) y la etapa 1 de `login-redirect-param` (#587, v0.113.1). **Abierto:** S2 (conexión automática sin clic; no hay spike de medición); etapas 2 y 3 de `login-redirect-param` (una tienda no sirve a otra: `getForeignStoreRedirectPath` no existe; menú del invitado: `StorefrontGuestMenu` no existe); anotar en `store-session-handoff/spec.md` §10.1 el valor de "Token verifications" del panel de Supabase y la decisión con Horacio (lo lee el usuario) | M | Con Horacio | Sí |
| 19 | **Offline y PWA (`feature/offline-compliance`).** Antes de mergear: pruebas manuales de la etapa 5 (`reviews/stage-5-manual-1.md`), la 7 (23 pasos) y `DELETE_DOCS` (8 pasos), matriz de dispositivos de `audits/offline-pwa.md` §5, y avisar a Arturo (`private-shell.tsx`, `private-header-nav.tsx`, `create-store-button.tsx`, `branch-edit-button.tsx`, `edit-store-images-button.tsx`, `stale-shifts-card.tsx`, mensajes). Deuda menor en `audits/offline-pwa.md` §8: captura de `beforeinstallprompt` sin confirmar, modo estricto en `saved-copy-banner.tsx`, `answered` con respuesta vacía en `revalidate-offline-access.ts`, medir sondeos (cola cada 5 s, `/api/health` cada 20 s), y dos tests que importan `vitest` (`order-permission-gating`, `refund-cancelled-order`: migrar a `bun:test` o sacar del runner). Fases siguientes (aviso de versión nueva, lectura y escritura offline del resto) en la auditoría | A | Con Horacio | Sí |

## Decisiones abiertas

- Waitlist de pre-lanzamiento: subirla antes del refactor global si el lanzamiento es pronto (`feature/waitlist-signup`; no existe código).
- Comisión de Mercado Pago: FREE 2% o 1% con QR.
- Cuenta corriente / fiado: pausada desde 2026-10-30; no existe modelo de clientes ni libro de movimientos.
- Pooler de Supabase y región de las funciones de Vercel.

## Backlog de features diferidas (nada en curso)

Ninguna está en un spec activo. Se quitó lo que ya existe (`CARGA_ERRONEA`). Detalle de diseño de varias en `branch-history.md`.

| Área | Features |
|---|---|
| Navi / IA | knowledge base en el system prompt (`feature/navi-knowledge-v1`), WhatsApp QR pre-fill, chatbot B2C |
| Productos | quickcreate, crop no destructivo V2, `feature/eslint-conventions` (diferida, con el compañero senior) |
| Órdenes | QUOTE a OPEN, restock selectivo, CSV, notas internas, mis órdenes en el perfil, unclaim, reembolso parcial por ítem, alias del cliente en TRANSFER, formulario de reseñas y moderación (hoy existe `create-review.action.ts`) |
| Mercado Pago | MP Point como método `MP_POINT` aparte de `CARD`, UI de disputa de contracargos, split de comisión, precio efectivo |
| Analytics | V2: desglose por categoría, comparación entre sucursales, PDF |
| Tienda | wheel picker de horarios, medios de pago avanzados |
| Infraestructura | recuperar los legales perdidos (`legal-recovery`, borradores en `agent-os/legal/`), legal i18n, GDPR anonymization |
| Producto | clientes y proveedores (R-60), recepción de CV (R-61), importación desde otras plataformas (R-64: hay soporte para Tiendanube), Excel en la importación |
| POS | badge de vencimiento próximo, mobile del POS (Cobrar fijo, zoom en iOS, tablets) |
