# Hoja de ruta compartida al lanzamiento (borrador para acordar con Horacio)

Escrito el 2026-11-08 por Arturo y Claude. Estado del código: `dev` y `main` en **v0.105.75** (PR #499).

**Para Horacio y su IA:** esto es una **propuesta**, no un reparto cerrado. Arturo no pudo hablarlo todavía con vos.
Léelo cuando te sirva, y en la sección 7 marcá qué tomás, qué preferís evitar y qué falta. Todo lo que dice "propuesta" se
puede cambiar. Las partes de **POS y tienda pública** son tuyas por definición (ver sección 2): lo que dice este
documento sobre ellas es lo que Arturo anotó mirando la app, no una orden.

Lo que está marcado como **verificado** se comprobó en el código o en GitHub (con la referencia). Lo marcado como
**hipótesis** o **a revisar** no.

---

## 1. Objetivo y fechas tentativas

Dos hitos, en lugar de una fecha única. El ritmo real de las últimas semanas (30/10 al 6/11: unos 40 PRs mergeados, casi
todos chicos; un PR mediano lleva más o menos un día) alcanza para esto, pero **el cuello de botella no es escribir
código: es revisar, verificar a mano, decidir y lo externo**.

| Hito | Fecha tentativa | Qué incluye |
|---|---|---|
| **Beta cerrada** con 2 o 3 clientes con muchos productos, acompañados | **~ lunes 30 de noviembre** | Fase 0 completa; Fase 1 sin Link de pago ni caja; legales mínimos y logo en los mails; una auditoría de cierre |
| **Lanzamiento público** | **~ 14 al 18 de diciembre** | Lo anterior + el barrido industrial, estandarizar padding y rutas, atajos y hints, lápices con explicación, notificadores y perfil público, Link de pago de Mercado Pago y la caja |

Supuestos: unos 4 días productivos por semana, merges el mismo día, sin sorpresas grandes.

**Qué mueve las fechas:**
1. Los legales: la revisión de alguien matriculado puede tardar días y no depende de nosotros.
2. Mercado Pago: el Link de pago y la decisión de la comisión (2% vs 1%) necesitan acuerdo y pruebas con usuarios de prueba.
3. La caja: si tarda más de una semana, el lanzamiento público se corre.
4. Cuánto pulido entra antes de la beta: meter el barrido industrial antes del 30 corre la beta una semana.
5. El plan de Supabase: para producción con clientes reales hace falta el plan Pro (backups diarios; el gratuito no los da).

## 2. Quién hace qué (propuesta)

- **Horacio:** POS y tienda pública (`features/storefront`, `app/[locale]/s/`, `features/sales`, producto público): caja,
  "últimas órdenes", sucursal de la sesión, Link de pago en POS y storefront.
- **Arturo (con Claude):** todo lo demás: administración de productos, stock, vencimientos, perfil, estilos, notificadores,
  carga masiva, legales, auditorías.
- **Compartido (se habla antes):** la regla de "este stock se cuenta" (`isStockTracked`; la usa también la tienda
  pública), las migraciones de Prisma y las variables de entorno.

## 3. Reglas de convivencia (salieron de problemas reales de las últimas semanas)

1. **Migraciones de Prisma:** nunca `prisma migrate dev` ni `migrate reset` contra la base compartida. Si faltan
   migraciones locales, Prisma ofrece resetear el esquema `public` entero. Se genera con `--create-only` y se aplica con
   `migrate deploy`. **Subí tus archivos de migración a tu rama el mismo día que los aplicás**: entre el 29/10 y el 6/11 hubo
   13 migraciones aplicadas a la base sin estar en ninguna rama (ver `pr-497-merge-dev-report.md`).
2. **Tests y base de datos:** hoy hay ~42 `*.integration.test.ts` que escriben en la base real y corren con
   `bun run test` (la convención del proyecto es `*.dbtest.ts` + `bun run test:db`). Mientras sigan así, **correr la suite
   completa en `dev` ejecuta tests contra la base compartida**.
3. **Vercel (plan Hobby):** los despliegues de commits de otra persona figuran "bloqueados". Arturo mergea los PRs con
   **"Create a merge commit"** (no squash ni rebase), así el commit en `dev`/`main` queda a su nombre y despliega.
4. **Variables de entorno:** el PR #497 trajo `CRON_SECRET`, `MP_RECONCILE_SECRET` y `ORDER_IP_HASH_SECRET`, que el
   código anterior no usaba. Tienen que estar cargadas en Vercel (producción).
5. **Un bump por PR mergeado**, hecho por Arturo/Claude en `dev` después del merge (`vX.Y.Z` + tag).
6. **Antes de tocar** algo de la zona del otro: avisar. Los conflictos del PR #497 fueron 15 archivos porque los dos
   tocamos vencimientos a la vez.

## 4. Lo ya verificado

| # | Hallazgo | Evidencia |
|---|---|---|
| V1 | **El 404 de las tarjetas de actividad del perfil público.** Las tarjetas reciben `subdomain=""`, el enlace queda `/stores//products/<id>` y el navegador lo colapsa a `/stores/products/<id>` (no existe). Además, esos enlaces apuntan a pantallas de **administración** (`ENTITY_ROUTES`) que un visitante no puede ver. | `features/user-profile/components/profile-tabs.tsx:97`; `features/activity-log/constants/activity-log-ui.constants.ts:24-29` |
| V2 | **Eliminar cuenta, hipótesis fuerte:** las tareas programadas que purgan cuentas anonimizadas autentican con `Authorization: Bearer $CRON_SECRET` (o `x-internal-secret`). Vercel solo manda esa cabecera si la variable existe en el proyecto; `CRON_SECRET` no aparecía en el código de `dev` antes del PR #497. Si no está cargada en producción, las 5 tareas de `vercel.json` devuelven 401 y no corren. | `app/api/profile/purge-anonymized-auth-users/route.ts`, `app/api/billing/cancel-anonymized-subscriptions/route.ts`, `vercel.json` |
| V3 | **El inventario de todas las tiendas se vació el 2026-11-04** (`variant_inventory`, `product_batches`, `batch_adjustments`, `inventory_movements` en 0), con productos y órdenes intactos. **No se encontró la causa.** Los datos eran de prueba; lo que importa es no repetirlo con datos reales. | consultas a la base el 2026-11-04 |
| V4 | Los 42 `*.integration.test.ts` acotan sus borrados por un dueño de prueba fijo, así que **no explican** por sí solos V3. El patrón es frágil igual: un filtro `undefined` en Prisma significa "sin filtro". | `__tests__/features/product-expiry/stock-lot-gaps.integration.test.ts:44-62` |
| V5 | Las ramas de imágenes que figuraban pendientes (recorte, edición de subidas, limpieza de huérfanos) **ya están mergeadas** (#462 a #474). | historial de PRs |

## 5. Hoja de ruta

Tamaños: **S** (una rama chica), **M** (una o dos ramas), **L** (varias ramas).
Responsable: **A** = Arturo con Claude, **H** = Horacio, **A/H** = se acuerda.

### Fase 0 · esta semana: base segura (casi no necesita decisiones)

| ID | Ítem | Resp. | Tam. | Notas |
|---|---|---|---|---|
| R-01 | Cargar `CRON_SECRET`, `MP_RECONCILE_SECRET`, `ORDER_IP_HASH_SECRET` en Vercel (producción) y comprobar que las 5 tareas corren | A (consola de Vercel) / H confirma cuáles son nuevas | S | Ver V2 |
| R-02 | Base de pruebas separada + backups y recuperación a un punto en el tiempo en producción | A | M | Necesita Supabase Pro; desbloquea R-04, R-18 |
| R-03 | Renombrar los `*.integration.test.ts` a `*.dbtest.ts` (o excluirlos del glob de `bun run test`) | H | S | Ver sección 3, punto 2 |
| R-04 | CI en GitHub (tipos, lint, tests sin base) para tener un chequeo que no dependa de Vercel | A | S-M | Después de R-03 |
| R-05 | Arreglar el 404 de las tarjetas de actividad del perfil público | A | S | Ver V1; hay que decidir a dónde debe llevar cada tipo de actividad |
| R-06 | Limpieza: borrar ramas remotas ya mergeadas y las 8 bases temporales `prisma_migrate_shadow_db_…` | A | S | |

### Fase 1 · correctitud y dinero

| ID | Ítem | Resp. | Tam. | Notas |
|---|---|---|---|---|
| R-10 | Stock de variantes: al pasar una variante de ilimitada a limitada queda con el stock fijo y no reacciona a sumar o restar en el detalle del producto. Unificar la regla "este stock se cuenta" | A/H | M | `isStockTracked` está duplicada en 4 lugares, uno es la tienda pública (H3 de `data-integrity-sweep-2026-11.md`) |
| R-11 | POS: la sección de últimas órdenes no actualiza o no carga | H | S-M | **2026-11-14:** causa encontrada y arreglo implementado en la etapa 12 de cajas (`agent-os/specs/2026-11-10-cajas/spec.md`, "Lo que cambió al implementar", etapa 12), en revisión y sin mergear. Eran dos cosas: el widget solo pedía las órdenes al cambiar de tienda (`router.refresh()` no vuelve a correr los hooks de cliente), y el cajón contaba "hoy" desde la medianoche UTC del servidor (de 21 a 24 h, hora argentina, desaparecían las ventas del día). Ahora las dos listas se recargan después de cada venta y el cajón usa el día argentino, para todas las tiendas; sin turno de caja siguen mostrando toda la tienda |
| R-12 | POS: preguntar qué sucursal o tienda usar en esa sesión | H | S | Propuesta: preguntar solo si hay más de una sucursal activa y recordar la última. **2026-11-12:** el POS recuerda la última sucursal elegida por persona y tienda (`localStorage`, validada contra las activas; si se archivó, usa la principal) para todas las tiendas, y con un turno de caja abierto la fija. Está en la etapa 9 de cajas (`agent-os/specs/2026-11-10-cajas/spec.md` §6.1), todavía sin mergear. No pregunta al entrar |
| R-13 | ~~Empleado no conectado con el detalle de sucursal~~ **Resuelto el 2026-11-09 (v0.105.91, opción b de D10):** el empleado no pertenece a una sucursal (trabaja en toda la tienda y puede rotar), y la tarjeta "Empleados" del detalle de sucursal lo dice y enlaza a Empleados | A | M-L | Hecho. Asignar empleados a sucursales queda descartado salvo que cambie la decisión |
| R-14 | Eliminar cuenta de punta a punta | A | M | Después de R-01 |
| R-15 | Link de pago de Mercado Pago en storefront y POS (compartible por WhatsApp), y resolver el "tax" de Lanzate | H (POS/storefront) + A (ajustes) | L | Depende de D1 |
| R-16 | Apertura y cierre de caja | H | L | Depende de D2 (alcance). **2026-11-12:** en curso en `agent-os/specs/2026-11-10-cajas/` (etapas en `tasks.md`). La etapa 9 (abrir caja desde el POS) ya está mergeada en `dev`. La 10 (cerrar caja en pasos, con cierre ciego, e ingresos y egresos desde el POS) está en revisión y sin mergear. Todo queda detrás de la bandera de cajas, apagada hasta la etapa 20. **2026-11-13:** la etapa 10 se mergeó (`v0.107.8`). La 11 (medio del reembolso y de la seña, reglas de caja al cobrar, cambiar método y anular en el detalle de la orden) pasó la revisión de código y está en tests, sin mergear; fuera de la bandera el detalle de la orden se ve igual que antes. **2026-11-19:** las etapas 1 a 19 están hechas y mergeadas en `dev` (hasta `v0.107.22`), todas detrás de la bandera de cajas, que sigue apagada. Además de abrir y cerrar caja: movimientos, retiros y aportes, reembolsos y señas desde la caja, historial y detalle de turnos, bajas de empleados y cierre de tiendas, avisos y mail, pagos a proveedor con plata asignada, balance general, gastos fuera de caja y turnos sin conexión. La **prueba manual completa** (los tres modos, con dueña, supervisor y dos cajeros) se hizo el 18 y 19 de noviembre y **no mostró fallos de cajas** (`agent-os/specs/2026-11-10-cajas/reviews/stage-20-manual-checklist.md`). **Encendida el 2026-11-19 (`v0.108.0`, PR #553):** toda tienda ve "Cajas" y arranca en "Sin cajas"; `lo-de-mauri` se limpió antes. Falta la prueba en una tienda real. Estado y qué falta: `agent-os/specs/2026-11-10-cajas/HANDOFF.md`; hallazgos abiertos: `agent-os/specs/2026-11-10-cajas/HALLAZGOS.md` |
| R-17 | **Carga masiva de productos** por Excel o CSV: mapeo de columnas, vista previa, errores por fila. La librería `xlsx` ya está en el proyecto | A | L | Clientes iniciales con muchos productos. Va **después de R-65 y R-66** (la columna de stock necesita saber a qué sucursal entra). Entrada en el diálogo "¿Cómo querés crear tu producto?" como "Importar desde archivo". Después: modelos de otras plataformas |
| R-18 | Prueba con catálogo grande (~5.000 productos): lista, búsqueda, formulario y POS | A + H (POS) | M | Necesita R-02 |
| R-19 | Auditorías de cierre: POS de punta a punta, creación de orden online, sucursales con lotes pendientes, permisos que se ven en la pantalla, formularios que reemplazan una lista al guardar | A/H | M | |
| R-20 | Integridad pendiente: 8 de 14 rutas que mueven stock no dejan movimiento (H4), el stock inicial solo pide `can_update_products` (H5), `set-explicit` es código muerto (H6), Navi sigue usando `updateInventoryAction` | A | M | H4 y H5 necesitan decisión de producto |
| R-65 | **Sucursal en el alta de producto**: hoy el stock inicial entra siempre en la sucursal principal sin decirlo (y si no hay principal activa se descarta sin aviso). Selector "Sucursal del stock inicial", visible solo si hay más de una sucursal activa; con una sola no se pregunta | A | M | El precio es por variante y vale para toda la tienda: un precio por sucursal sería un cambio de esquema aparte (decisión abierta). Con vencimientos el lote ya lleva su sucursal |
| R-66 | Auditoría de dónde la sucursal es implícita (alta y edición de producto, POS, tienda pública, cargas masivas, Navi) y arreglo de lo que se encuentre | A | M | **Auditado el 2026-11-09:** informe en `implicit-branch-2026-11.md`. Hecho: filas de stock explícitas validadas, selector al editar (D, v0.105.95), Navi pregunta la sucursal (E, v0.105.96; falta verla en vivo), D12 (v0.105.93) y tests del alta contra la base real (2026-11-11). Pendiente: la decisión D11. La carga masiva (R-17) sigue la misma regla: una sucursal elegida para todo el archivo. **Precio por sucursal: no se hace** (decidido el 2026-11-09) |

### Fase 2 · primera impresión (ramas chicas por área)

| ID | Ítem | Resp. | Tam. | Notas |
|---|---|---|---|---|
| R-30 | Estilo industrial completo en todo (formularios, botones, botones de cards, perfil, perfil público, detalles de producto, variante, sucursal…) con **un solo token de redondeo** para poder volver a redondeado al instante en lo que haga falta | A | L | Primero el token, después barrido por áreas con checklist |
| R-31 | Estandarizar el padding entre header y main y las rutas (elegir cuál es el estándar; hoy lo cumplen la lista de productos y la de órdenes) | A | M | Auditoría primero |
| R-32 | Sistema de atajos y hints: auditarlo y aplicarlo; el hint no aparece en la lista de tiendas de la segunda tienda ni en las de empleado | A | M | |
| R-33 | Poner la ruta de reportes de vencimientos en el sidebar que le corresponde | A | S | La ruta ya existe |
| R-34 | Lápiz gris con explicación cuando no se puede editar precio o stock, con enlace a la sección (como se hizo con vencimiento) | A | M | |
| R-35 | Aviso de producto con nombre repetido: sacarlo o pulirlo | A | S | Propuesta: pista suave bajo el campo con enlace al existente, nunca un bloqueo |
| R-36 | Imágenes: arrastrar para elegir qué se muestra y que recortar no moleste | A | M | |
| R-37 | Notificadores: arreglarlos; el del perfil público queda aislado; conectar comentarios y likes con la tienda; decidir dónde ofrecer el ingreso al perfil público | A | L | Ya hay tablas de comentarios y likes. Si no llega, ocultar las entradas al perfil público en el lanzamiento |
| R-38 | "Que nada quede perdido": mapa de qué función puede conectarse con otra (analíticas, notificaciones, historial…) | A | M | Es una auditoría |
| R-39 | Modo tarjeta en las listas | A | S | Propuesta: esconderlo, no borrarlo |
| R-40 | Verificador de cámara/escáner: detectar y conectar en vivo | A | S-M | Va dentro de la experiencia del escáner |

### Fase 3 · confianza

| ID | Ítem | Resp. | Tam. | Notas |
|---|---|---|---|---|
| R-50 | Legales: recuperarlos o redactar términos, privacidad, cookies, devoluciones y arrepentimiento | A | M + externo | Claude arma la estructura; **la revisión legal la tiene que hacer alguien matriculado** **Estado 2026-11-23:** borradores en `agent-os/legal/` (00 a 06) y versiones provisorias de Términos, Privacidad y Cookies en `agent-os/legal/provisional/`; falta la revisión de la abogada, definir la sociedad titular y una página pública de planes. |
| R-51 | Que el mail llegue con el logo de Lanzate | A | S | A verificar |

### Offline y PWA · hacerlo antes del lanzamiento (decisión D2 de la fase, 2026-12-05)

| ID | Ítem | Resp. | Tam. | Notas |
|---|---|---|---|---|
| R-67 | Offline y PWA, fase 1: app instalable, POS y cajas que abren y venden sin conexión, inicios en solo lectura, precarga, indicador global y limpieza al cerrar sesión o perder una tienda | A/H | L | Rama `feature/offline-compliance` (solo local por ahora). Spec: `specs/2026-12-05-offline-pwa-compliance/`; auditoría y resultado de la prueba: `audits/offline-pwa.md`. **Estado 2026-12-11:** código de las etapas 1 a 8 hecho, con tests, y probado a mano en Chrome 159 de Windows contra `localhost`. **Falta:** decidir los hallazgos de `branch-plan.md` filas 23 a 26 (la 20 queda como refactorización a futuro), probar en un servidor externo (el modo avión real no es concluyente en `localhost`) y en otros aparatos (iPhone, Safari, Firefox, Edge, Android), y avisar a Arturo (shell, menú, mensajes, auth) y a Horacio (POS y cajas) antes del merge. Por la decisión D2 del spec, el lanzamiento público o la beta se mueve hasta terminar las 9 etapas |

### Después del lanzamiento, o validar con usuarios

| ID | Ítem | Notas |
|---|---|---|
| R-60 | Clientes y proveedores | Primero un análisis corto de qué datos ya existen (compradores de órdenes, etc.), costos y dónde se usarían |
| R-61 | Reclutamiento: recibir CV al reclutar empleados | |
| R-62 | Pausar una tienda por inactividad | Idea; antes, un aviso por mail ya aporta |
| R-63 | Formularios de sucursal y configuración por secciones (de 5 o 7 pasos a 3 o 4, como productos) | |
| R-64 | Importación desde modelos de otras plataformas (los CSV que exportan Tienda Nube y similares: mapeo de sus columnas a las nuestras) | Después de R-17 |

## 6. Decisiones abiertas

| ID | Decisión | Quién | Contexto |
|---|---|---|---|
| D1 | Comisión de Lanzate: 2% o 1% | Arturo + el compañero senior | `project_commission_rate_review` |
| D2 | ~~Alcance de la caja v1 (apertura con monto, cierre con arqueo por método y diferencia)~~ **Resuelta de hecho (2026-11-19), a confirmar por Horacio:** el alcance quedó definido en `agent-os/specs/2026-11-10-cajas/spec.md` y está construido y probado; incluye apertura con monto, cierre (ciego o no) con arqueo y diferencia, movimientos, retiros, pagos a proveedor, balance, gastos fuera de caja y turnos sin conexión. | Horacio + Arturo | Se enciende en la etapa 20; ver R-16 |
| D3 | Sucursal al iniciar el POS (R-12) | Horacio | |
| D4 | A dónde llevan las tarjetas de actividad del perfil público (R-05) | Arturo | |
| D5 | Dónde se ofrece el ingreso al perfil público (R-37) | Arturo | |
| D6 | Modo tarjeta: esconder o quitar | Arturo | |
| D7 | Pausa por inactividad: ¿se hace o queda como idea? | Arturo | |
| D8 | Plan Pro de Supabase antes de la beta | Arturo | |
| D9 | Confirmar las decisiones A, B y C del informe `pr-497-merge-dev-report.md` (un solo chip "En revisión", textos del diálogo, filtro "Rechazados") | Horacio | Ya están mergeadas; es para confirmar o corregir |
| D10 | ~~Empleados y sucursal (R-13)~~ **Resuelta el 2026-11-09: (b)**, tarjeta informativa. Cada empleado rota entre sucursales, así que no se asigna a una | Arturo | Hecho en v0.105.91 |
| D11 | Sin sucursal principal abierta, ¿el alta de producto falla con un mensaje o crea el producto sin stock (como hoy, sin avisar)? | Arturo + Horacio | Recomendación: fallar con mensaje. Ver hallazgo C de `implicit-branch-2026-11.md` |
| D12 | ~~Repartir stock entre sucursales al crear~~ **Resuelta el 2026-11-09:** no hace falta. Se elige una sucursal y se suma en la otra después, con la sucursal sin stock a la vista | Arturo | Hecho en v0.105.93 |

## 7. Para Horacio: qué sumar o evitar

Completá esta tabla (o decile a tu IA que lo haga). Si algo no te cierra, escribilo debajo.

| ID | Lo tomo | Que lo tome Arturo | Prefiero evitarlo | Comentario |
|---|---|---|---|---|
| R-03 | | | | |
| R-11 | | | | |
| R-12 | | | | |
| R-15 | | | | |
| R-16 | | | | |
| R-18 (parte POS) | | | | |

**Ítems que a vos te falten (agregalos):**

-

**Preguntas:**
1. ¿Hay algo de las fases 1 y 2 que ya tengas hecho o a medias en tu rama?
2. ¿La caja que imaginás es una sesión por sucursal y por empleado, o una por tienda?
3. ¿Qué parte del Link de pago de Mercado Pago preferís que haga Arturo (ajustes, configuración) y cuál vos (storefront y POS)?
4. ¿Para cuándo podés subir tus migraciones y los `*.integration.test.ts` renombrados?

## 8. Riesgos

1. **Una sola base para desarrollo, pruebas y producción.** Hasta que exista R-02, cualquier script o test puede afectar datos
   que mañana serán de clientes. V3 sigue sin explicación.
2. **El plan Hobby de Vercel** obliga a que Arturo mergee todo; si no está, nada despliega.
3. **Zonas compartidas** (stock, migraciones, permisos): los conflictos del PR #497 fueron todos ahí.
4. **Legales y Mercado Pago** tienen tiempos que no controlamos.

## 9. De dónde sale esto

- La libreta de Arturo (noviembre de 2026), incorporada completa.
- `agent-os/audits/data-integrity-sweep-2026-11.md` (H1 a H6) y `context-for-horacio-stock-refactor-2026-11.md`.
- `agent-os/audits/pr-497-merge-dev-report.md` (el merge del PR #497 y lo que se encontró).
- `agent-os/branch-plan.md` y `agent-os/refactor-log.md` (historial).
- `AGENTS.md`: convenciones (imports con `@/`, tipos en `types/`, constantes en `constants/`, Prisma solo en `*.data.ts`).
