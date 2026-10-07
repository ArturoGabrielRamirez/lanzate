# Crear tienda

> Parte de la documentación de ciclo de vida de Cuenta/Tienda/Sucursal. Ver el [índice](./account-store-branch-lifecycle.md) para el resumen general, el diagrama de cascadas, y el mapa de qué hallazgo vive en qué archivo.

## Mi idea original

La creacion de una tienda deberia poder guardar los datos del formulario en DB asignando la tienda a la cuenta que la crea, el owner de esa cuenta. Las tiendas creadas deberan crear una sucursal inicial "main" sobre la cual van a operar.

## Puntos de entrada
- Wizard multi-paso → [create-store.action.ts](../features/stores/actions/create-store.action.ts). Único punto de entrada — siempre lo ejecuta el dueño-a-ser, no hay un actor alternativo (no existe "crear tienda para otro").

## Cambios en la DB

| Tabla | Qué pasa |
|---|---|
| `stores` | `name`, `description`, `subdomain` (minúsculas), `logoUrl`, `coverImage`, `storefrontEnabled` (default `true`), `ownerId`. Defaults: `isEnabled = true`, `taxRate = 0` |
| `branches` | La sucursal **principal** (`isMain = true`), con el mismo nombre que la tienda y los datos de contacto/horarios/envío del wizard. Si el wizard no trae valores, `supportsDelivery`/`supportsPickup` arrancan en `true` (distinto del default de la DB) |

**No se crean** filas de `StoreTheme`, `StoreCheckoutSettings`, `StorePosSettings`, `StoreAlertSettings`, `StoreLegalContent` ni `BranchPaymentMethod`: se crean on-demand (upsert) cuando el usuario las configura.

## Flujo / secuencia
[create-store.action.ts](../features/stores/actions/create-store.action.ts) → [create-store.service.ts](../features/stores/services/create-store.service.ts) → [create-store.data.ts](../features/stores/data/create-store.data.ts)

1. `requireAuth` + validación del wizard (`createStoreMultiStepSchema`).
2. **Una sola transacción** hace todo lo siguiente, atómicamente:
   - **Lockea la fila del usuario** (`SELECT ... FOR UPDATE` sobre `users`, mismo patrón que `computeAvailableQuantity` para no vender de más) — así, si dos creaciones del mismo usuario llegan casi juntas, la segunda espera a que la primera termine antes de leer el conteo.
   - **Límite por plan**: lee la suscripción (default `FREE`) y cuenta las tiendas **activas** del usuario (`deletedAt = null`), ya con el lock tomado. Si alcanzó el límite: `LIMIT_REACHED_FREE`/`LIMIT_REACHED_PRO`.

     | Plan | Tiendas | Sucursales por tienda |
     |---|---|---|
     | FREE | 1 | 2 |
     | PRO | 3 | 10 |
     | ENTERPRISE | 10 | 50 |

   - Crea la fila de `stores` y la sucursal principal en `branches` (ver Cambios en la DB).
3. Fuera de la transacción: email `StoreCreatedEmail` y log `STORE_CREATED` (fire-and-forget).

## Decisiones de negocio

**Subdominio** (`createStoreSchema`/`createStoreMultiStepSchema`, [schemaFactory.ts](../features/stores/schemas/schemaFactory.ts)): formato `a-z0-9-`, 3–63 caracteres, y rechaza contra una lista de reservados ([reserved-subdomains.ts](../features/subdomain/constants/reserved-subdomains.ts) — `www`, `admin`, `api`, `soporte`, `pagos`, etc.) para evitar que una tienda se registre con un nombre que suene oficial, o que choque con una ruta propia de la plataforma a futuro. No hay chequeo de disponibilidad en vivo mientras se escribe (sí existe para `username`) — si choca con una tienda activa, se entera recién al enviar el wizard, con la constraint `@unique` de Prisma.

**Cuenta con borrado pendiente — evaluado, decisión deliberada de no agregar un chequeo**: `createStoreService` no revisa `deletionRequestedAt`, sólo lo hace el gate de `proxy.ts` (ver [account-delete.md](./account-delete.md), tabla de alcance). A diferencia de otros casos (POS, sucursales) acá no hay otro actor posible — `createStoreAction` siempre usa a quien está logueado como dueño de la tienda nueva, así que el único camino para saltear esto es que el propio dueño tenga una pestaña del wizard ya abierta desde antes de pedir el borrado. Y a diferencia del gate de tienda cerrada (`requireStoreAccess`, un chequeo que corre al *renderizar* una página anidada, por lo que una Server Action puede no pasar por ahí), el gate de borrado pendiente vive en `proxy.ts`, un middleware que intercepta por *pathname* antes de llegar a cualquier handler — una Server Action le pega al mismo pathname que la página, así que en principio también la intercepta. Sumado a que el peor caso (una tienda de más, sin plata ni comprador de por medio) es trivialmente corregible, no se justifica el chequeo extra.

**Cerrar y volver a crear resetea el cupo del plan sin cooldown — decisión deliberada, no un hueco**: `countUserStoresData` (usado por el chequeo de límite en `createStoreService`) sólo cuenta tiendas con `deletedAt: null`. Como cerrar una tienda ([store-delete.md](./store-delete.md)) es soft-close inmediato y libera el `subdomain` original, un dueño FREE puede cerrar su única tienda y crear una nueva al segundo siguiente, sin ningún período de enfriamiento — en los hechos, el límite "1 tienda" de FREE es "1 tienda activa a la vez", no "1 tienda en la vida de la cuenta". Esto es intencional: es el mismo caso de uso real de un comercio que cierra un local y abre otro, y no hay ningún recurso gratuito limitado por tiempo que se pueda explotar reciclando el ciclo cerrar→crear (no hay trial, no hay cupo que se "recarga" con beneficio extra). Mismo patrón de grandfathering implícito que el downgrade de plan (ver [store-delete.md](./store-delete.md), hallazgo #16) — ninguno de los dos está pensado como abuso, pero tampoco estaba declarado como decisión hasta ahora.

## Observaciones

**(Resuelto) La lista de subdominios reservados no tenía respaldo a nivel data**: `createStoreData` ([create-store.data.ts](../features/stores/data/create-store.data.ts)) insertaba lo que le pasaran, sin validar nada — el chequeo contra `RESERVED_SUBDOMAINS` vivía únicamente en el schema de Yup. Hoy no hay otro call site que cree tiendas (confirmado por auditoría: único insert real de `Store` en toda la base de código, sin seeds ni scripts de admin que lo salteen), así que no era explotable — pero una futura feature de "transferir subdominio" que no pasara por esos schemas lo saltearía sin darse cuenta.

    **Corregido**: se extrajo [`isReservedSubdomain`](../features/subdomain/constants/reserved-subdomains.ts) como única fuente de verdad junto a `RESERVED_SUBDOMAINS` (mismo espíritu que la deduplicación de `schemaFactory.ts` de más abajo); `storeBasicInfoSchema` ahora la llama en vez de inlinear `.includes(...)`. Se agregó además un segundo guard en [`createStoreService`](../features/stores/services/create-store.service.ts) — no en `createStoreData` ni con una constraint de DB: el data function es explícitamente "sólo Prisma, sin lógica de negocio" (mismo criterio que ya separa `data/` de `services/` en todo el resto del código, igual que el chequeo de límite de plan que vive al lado), y una constraint de DB atada a esta lista reintroduciría justo la friction que el comentario de `reserved-subdomains.ts` dice evitar ("no need to touch anything else when adding entries") para un riesgo hoy no explotable. El guard tira `STORE_ERROR_MESSAGES.SUBDOMAIN_RESERVED` (`errors.store.subdomainReserved` en `es.json`/`en.json`) si el subdominio normalizado está reservado — no cambia nada para el flujo actual (Yup ya bloqueaba antes de llegar al service), pero cualquier feature futura que cree o actualice el subdominio a través de `createStoreService` queda cubierta sin tener que acordarse de redeclarar el chequeo.

**(Resuelto, auditoría posterior) `schemaFactory.ts` duplicaba las reglas de `name`/`description`/`subdomain` y de `phone`/`email` hasta tres veces, mismo patrón que el hallazgo #11 de [account-create.md](./account-create.md).** [`createStoreSchema`](../features/stores/schemas/schemaFactory.ts) (validación client-side del Step 1 del wizard, `store-basic-info-step.tsx`) y [`createStoreMultiStepSchema`](../features/stores/schemas/schemaFactory.ts) (validación server-side en `createStoreAction`) redefinían las mismas reglas de `name`/`description`/`subdomain` —incluido el chequeo de `RESERVED_SUBDOMAINS`— de forma completamente independiente. Lo mismo pasaba con `phone`/`email`, redefinidos una tercera vez en `createStoreContactSchema` (Step 2, `store-contact-step.tsx`). El propio archivo ya documentaba haber cerrado esta misma trampa para los campos de sucursal (`createBranchSchema`, que compone fragmentos de [`branch.schema.ts`](../features/stores/schemas/branch.schema.ts) en vez de redeclarar), pero nunca se aplicó el mismo arreglo a los campos de tienda. De paso, redefinir `phone`/`email`/`address` a mano en `createStoreMultiStepSchema` había dejado pasar el mismo bug que motivó el fix original: le faltaba el transform `''→null` que sí tienen los fragmentos de `branch.schema.ts`, así que un campo de contacto dejado vacío en el wizard de tienda podía fallar la validación de formato (`.email()`) en vez de tratarse como "sin dato". **Corregido**: se extrajo [`storeBasicInfoSchema`](../features/stores/schemas/store.schema.ts) (nuevo archivo, mismo patrón que `branch.schema.ts`) con `name`/`description`/`subdomain`; `createStoreSchema`, `createStoreMultiStepSchema` y `createStoreContactSchema` ahora componen ese fragmento más los de `branch.schema.ts` (`branchContactSchema`/`branchAddressSchema`/`branchFulfillmentSchema`) en vez de redeclarar nada — una sola fuente de verdad para las tres, y el transform `''→null` llega gratis a los tres puntos que lo necesitaban. Test de regresión en [`schemaFactory.test.ts`](../features/stores/schemas/__tests__/schemaFactory.test.ts).

**No hay hallazgos numerados específicos de "crear tienda" en la auditoría general** — ver [nice-to-haves.md](./nice-to-haves.md) para el pendiente de chequeo de disponibilidad de subdominio en vivo, y [store-delete.md](./store-delete.md) hallazgo #16 para la decisión de "grandfathering" de plan que también aplica acá.
