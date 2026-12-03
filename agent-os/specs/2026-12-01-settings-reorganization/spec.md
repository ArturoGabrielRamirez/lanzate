# Reorganizar la configuración de la tienda: plan técnico

Fecha del plan: 2026-12-01. Se escribe contra el código de hoy (rama `perf/pos-new-sale-fast-load`, base `v0.113.0`). Requisitos: `planning/requirements.md`. Reglas comunes: `agent-os/standards/feature-pipeline.md`.

## 1. Resumen

- **Se construye:** un sidebar de Configuración con encabezados de grupo (`NavBtn.group`), el mapa nuevo de ocho entradas (Tienda / Ventas / Avisos / Zona de peligro) con sus atajos, la ruta nueva `settings/shipping` ("Envíos y límites"), la tarjeta de Mercado Pago dentro de "Cobros", la redirección de `/settings`, la edición de nombre y descripción de la tienda en "General" (dueño y empleados con `can_manage_store`) y los textos a mano de Apariencia y de la tarjeta de WhatsApp pasados a `messages`.
- **Se renombra (no se borra):** "Tienda habilitada" (`Store.isEnabled`) pasa a llamarse **"Pausar operaciones del equipo"**. Es el freno de emergencia que ya existe: apagarlo bloquea a los empleados y no al dueño ni a la tienda online. Cambian textos, insignias y el sentido del interruptor en pantalla (ver D1); no cambia ninguna regla del servidor ni la columna.
- **Se borra:** cuatro componentes muertos (`TaxRateCard`, `LimitToggleRow`, `PaymentsBranchesSection`, `AlertCard`).
- **Se conecta:** el % de seña por defecto (`depositDefaultPercent`) al cobro del POS: al elegir "Reservar" el monto se precarga con `total × % / 100`, editable. Es solo cliente (sin servidor ni esquema); si resulta que hace falta más, se oculta el campo (plan B en la etapa 3).
- **No se construye:** migraciones ni cambios en `prisma/schema.prisma` (la columna `store_checkout_settings.default_fulfillment_type` queda sin uso), desplegables en el sidebar, Perfil → Configuración, envío de mails de Alertas, los tres interruptores 🚧 del POS, cuenta corriente, otros documentos legales.
- **Corrección de los requisitos (ya resuelta por el usuario):** la primera versión del plan descubrió que `Store.isEnabled` sí lo lee `require-store-access.service.ts:121` (bloquea empleados) y las insignias. El usuario decidió conservarlo y renombrarlo; el bloqueo y las insignias **no cambian de comportamiento**. Ver 4.1 y D1.

## 2. Estado del código de partida

### 2.1 Navegación de Configuración (las copias que hay que mantener sincronizadas)

| # | Qué | Dónde | Qué cambia |
|---|---|---|---|
| N1 | Fuente de las entradas (caso `settings`: 8 ítems planos, con `shortcut`) | `features/stores/constants/store-admin-sidebar.constants.tsx:272-282` | Nuevo orden, nombres, grupos y atajos; sale `mpAccount`; entra `shipping`; `payments` pasa a activo también en `payments/mp-account` |
| N2 | Filtro por permisos compartido con la barra móvil (`getStoreSectionNavItems`); el caso `settings` solo oculta `/settings/danger` a los no dueños | `features/stores/utils/store-section-nav.ts:119-122` | Sin cambios de código: el filtro por `endsWith('/settings/danger')` sigue valiendo. Se verifica con test |
| N3 | Barra móvil: toma los `NavBtn` de N2 y copia solo `label/icon/href/disabled/active` | `features/stores/constants/floating-nav-store.config.tsx:127-134` | Sin cambios: ignora `group` por construcción. Se agrega un test |
| N4 | Etiquetas del sidebar de escritorio (objeto `subNavLabels` armado a mano) | `features/stores/components/store-side-nav.tsx:28-53` | Sale `mpAccount`; entran `shipping` y los tres rótulos de grupo |
| N5 | Etiquetas de la barra móvil (otro objeto armado a mano) | `features/stores/components/store-floating-nav-registrar.tsx:39-64` | Ídem |
| N6 | Etiquetas de `StoreAdminSidebar` (sin uso: está comentado en `app/[locale]/(private)/stores/[subdomain]/layout.tsx:12,119`; verificado con `Grep`, ningún otro lo importa) | `features/stores/components/store-admin-sidebar.tsx:147-166` | Se actualiza el objeto para que compile (los campos nuevos de `SubNavLabels` son obligatorios). **No** se borra el archivo (fuera de alcance) |
| N7 | Tipo de las etiquetas | `features/stores/types/sidebar.types.ts:38-45` | `mpAccount` sale; `shipping`, `groupStore`, `groupSales`, `groupNotices` entran |
| N8 | Atajos de letra (un `useHotkeys` por letra; `k` = Cuenta MP en `:88-92`; el `e` de vencimientos en `:178-182` ignora Configuración) | `features/stores/components/store-keyboard-shortcuts-provider.tsx:72-122` | Sale `k`; entra `e` para Configuración (a mano, como las demás letras); comentarios al día |
| N9 | Barra de atajos de abajo (`storeSettingsShortcuts`: `['G','C','K','O','Q','V','L','Z']`) | `features/global/constants/keyboard-shortcuts.ts:141-148` | Sale `K`, entra `E`, y **se reordena** a `['G','V','L','C','E','O','Q','Z']` |
| N10 | Lista del diálogo de ayuda de atajos (entradas `G, C, K, O, Q, V, L, Z` con `conditionText: 'conditions.tabSettings'`) | `features/global/constants/keyboard-shortcuts.ts:637-685` | Sale `K`, entra `E`, y **se reordena** a `G, V, L, C, E, O, Q, Z` (el test compara el orden); textos nuevos en `messages` (`shortcuts.store.settings*`, `es.json:8076-8084`); sale `shortcuts.store.settingsMpAccount` |
| N11 | Títulos y migas de pan por sección (`general/payments/pos/alerts/appearance/danger`; **no** tiene `legal`) | `features/stores/constants/store-page-header.constants.ts:30-41`, usado en `features/stores/hooks/use-store-page-header-data.ts:91-103` | Nombres nuevos; entran `shipping` y `legal` |
| N12 | Claves de sección | `features/stores/constants/routes.ts:4-12` | Entra `SHIPPING: 'shipping'` |
| N13 | Enlace de la guía "Configuración → Pagos → MercadoPago" | `features/guide/constants/guide-content.ts:192-193` | Texto con el nombre nuevo |

Los requisitos nombran tres copias (N1 + N2/N3, N4/N5, N8); en el código hay **cinco más** que repiten nombres o atajos (N6, N9, N10, N11, N13). Todas entran en el plan.

### 2.2 `Store.isEnabled` ("Pausar operaciones del equipo")

Se **conserva** y se renombra solo en la interfaz. Todo lo que lo lee o lo escribe sigue igual; cambian textos y el sentido del interruptor en pantalla.

| Qué | Dónde | Hoy | Qué cambia |
|---|---|---|---|
| Columna | `prisma/schema.prisma:516` | `Boolean @default(true) @map("is_enabled")` | **No se toca** |
| Interruptor "Tienda habilitada" | `features/stores/components/settings/general/general-settings-content.tsx:59-76` (`checked={settings.isEnabled}`, `handleToggle("isEnabled", v)`) | Encendido = tienda operando | Pasa a "Pausar operaciones del equipo" con sentido invertido en pantalla (D1): `checked={!settings.isEnabled}` y `onCheckedChange={(paused) => handleToggle("isEnabled", !paused)}`. El estado del formulario sigue guardando `isEnabled` tal cual |
| Esqueleto de la pantalla | `.../general-settings-skeleton.tsx:29-35` (`label={t("isEnabled.label")}`) | Muestra el ítem | Usa la clave nueva `pauseTeam.label` |
| Tipos | `features/stores/types/general-settings.types.ts:2,7,13` | `isEnabled` en los tres | **Sin cambios** |
| Lectura para la pantalla | `features/stores/data/get-store-general-settings.data.ts:8,14` | `select`/`return` de `isEnabled` | **Sin cambios** |
| Escritura | `features/stores/actions/update-store-general-settings.action.ts:29-43` (solo dueño, `getOwnedStoreByIdData`) y `data/update-store-general-settings.data.ts` | Guarda `isEnabled` y `storefrontEnabled`; registra `STORE_STATUS_UPDATED` si cambia alguno | **Sin cambios** (el dato guardado sigue siendo `isEnabled`; solo el dueño puede pausar y reactivar, así que un empleado no se des-pausa solo) |
| Dato del layout | `features/stores/actions/get-store-layout-data.action.ts:42`, `StoreLayoutData` (`types/store.ts:132`) | Se devuelve; nadie lo usa | **Sin cambios** (el usuario pidió no tocar el layout) |
| **Bloqueo a empleados** | `features/stores/services/require-store-access.service.ts:121-123` (`assertActionAccess`, vale para `requireStoreAccessForAction` `:87` y `...BySubdomain` `:105`) | Un no dueño recibe `STORE_ERROR_MESSAGES.DISABLED` en toda acción con `is_enabled = false` | **Sin cambios de lógica ni de archivo.** Ese archivo no se toca |
| **Insignias** | `features/stores/components/store-card.tsx:195` (compacta, solo la inicial) y `:287` (completa); `features/stores/components/store-header-visual.tsx:155` (solo dueño) | "Deshabilitada" si `!store.isEnabled` | Pasan a "Pausada" (ver 6.2). Cambian el texto y el nombre de las claves; la condición no |
| Bloque comentado de `store-card.tsx` | `store-card.tsx:205-234` (comentario `{/* ... */}` con una copia vieja de la tarjeta; contiene `:223`, que **no** es código vivo) | Código muerto, no se ejecuta | **No se toca** (no es parte del pedido). Solo `:195` y `:287` se editan; el comentario sigue nombrando `disabledBadge`, y eso es aceptable |
| Escritura al cerrar la tienda | `features/stores/data/delete-store.data.ts:44` (`isEnabled: false`), `services/delete-store.service.ts:18` | El cierre apaga la tienda | **Sin cambios** |
| Mensaje de error | `features/stores/constants/messages.ts:50` (`DISABLED: 'errors.store.disabled'`), texto en `messages` (`es.json:898`, `en.json:894`) | "Esta tienda está deshabilitada. Contactá al dueño…" | Cambia **solo el texto** (6.2). La clave y la constante se quedan: la usan el plan de carga rápida del POS y tres tests |
| Tests existentes | `__tests__/features/stores/check-store-access.test.ts:109-112`, `activate-expiry-with-lots.action.test.ts`, `get-expiry-activation-preview.action.test.ts` | Prueban el bloqueo y el mensaje por constante | **Siguen igual** |
| Lo que no lee `isEnabled` (verificado) | `lib/`, `scripts/`, `proxy.ts`, `features/storefront`, `features/stores/data/find-user-pos-stores.data.ts` | — | Nada que cambiar |

Los demás `isEnabled` del repo (medios de pago de sucursal: `BranchPaymentMethod.isEnabled`, `schema.prisma:618`) **no tienen relación** y no se tocan.

**Claves de `messages` duplicadas por nombre (cuidado):** hay tres juegos con "disabled" en el nombre y solo dos son de esta obra. Se trabaja siempre por **ruta completa**:
- `store.header.disabledTooltip` y `store.header.disabledBadge` (`es.json:1756-1757`, `en.json:1752-1753`): se **renombran** a `store.header.pausedTooltip|pausedBadge`.
- `store.storeCard.disabledBadge` (`es.json:2729`, `en.json:2720`): se renombra a `store.storeCard.pausedBadge` y se agrega `store.storeCard.pausedTooltip`.
- `errors.store.disabled` (`es.json:898`): la clave **no** se renombra, solo el texto.
- **No tocar:** `storefront.checkout.branch.disabledTooltip` (`es.json:7507`), `errors.cashRegisters.disabled`, `shortcuts.hintModes.disabled`.
- Antes de renombrar, `Grep` por la ruta completa y por `t("disabledBadge")` / `t("disabledTooltip")` en los dos componentes (hoy solo `store-card.tsx:196,197,225,289` y `store-header-visual.tsx:156,157`; `:225` está dentro del bloque comentado).

### 2.3 Pagos / Cobros / Mercado Pago

| Qué | Dónde | Hoy | Qué cambia |
|---|---|---|---|
| Página "Pagos" | `app/[locale]/(private)/stores/[subdomain]/settings/payments/page.tsx:39-58` | En orden: medios de pago, envío, mínimos/impuesto, plazos de reserva, todo dentro de `PaymentsAccordionProvider` | Queda: tarjeta de MP (arriba), medios de pago y plazos de reserva. Envío y mínimos/impuesto pasan a la página nueva |
| Página nueva | `settings/shipping/page.tsx` (no existe) | — | `ShippingSettingsCard` y `MinimumsTaxesCard`, mismo patrón de permisos que `payments/page.tsx:33-35` (`can_manage_store` + `StoreAccessDenied`) |
| Acordeón de las tarjetas | `features/stores/providers/payments-accordion-provider.tsx:13` (abre `"payment"` por defecto); `usePaymentsAccordionSection` lo exigen `PaymentSettingsCard`, `ShippingSettingsCard` y `MinimumsTaxesCard` (`"payment"`, `"shipping"`, `"minimums"`) | Una sola página con las tres | El proveedor recibe `initialSection` opcional (por defecto `"payment"`); la página nueva pasa `"shipping"` |
| Tarjeta de conexión de MP | `features/marketplace/components/payments-mercadopago-connect-section.tsx` (servidor; muestra un aviso "solo dueño" a quien no es dueño) y `mercadopago-connect-card.tsx` (cliente, lee `?mp_connected` / `?mp_error` para el aviso `:36-48`) | Solo en `settings/payments/mp-account/page.tsx:46-53` | Se monta en `payments/page.tsx`; sale de `mp-account/page.tsx` |
| Página de saldo | `.../settings/payments/mp-account/page.tsx:25-70` (solo dueño; saldo y pagos recientes si `isConnected`) | Repite la tarjeta de conexión | Sin la tarjeta; con acceso "Volver a Cobros"; si no está conectado, un aviso con el enlace a Cobros |
| Enlaces a `mp-account` o `payments` | Callback OAuth `app/api/marketplace/mercadopago/callback/route.ts:27` (vuelve a `settings/payments?...`); `mp-reauth-alert-banner.tsx:37`; `notify-mp-needs-reauth.service.ts:11`; home de operaciones `operations/(home)/page.tsx:56-59`; `mercadopago-connect-card.tsx:173` ("Ver cuenta"); `features/stores/components/create-branch-form/payment-method-config-dialog.tsx:161` | Todos válidos hoy | El callback, el aviso, el mail y la home **ya apuntan a `payments`**, que ahora sí tiene la tarjeta: sin cambios. El diálogo (`:161`, "Conectar MP" cuando no hay conexión) apunta a `mp-account`, que ya no tendrá la tarjeta: **se cambia a `settings/payments`** |
| `/settings` a secas | No existe `settings/page.tsx` | 404 | Redirección a `settings/general` (patrón de `stores/[subdomain]/page.tsx:24-28`: `redirect(\`/${locale}/stores/${subdomain}/...\`)`) |

### 2.4 POS: seña por defecto

| Qué | Dónde | Hoy |
|---|---|---|
| Ajuste | `features/stores/components/settings/pos/pos-checkout-card.tsx:104-121` (`NumberField`, 0-100) | Se guarda en `StorePosSettings.depositDefaultPercent` (`schema.prisma:737`, default 30) |
| Llega al cliente del POS | `features/stores/services/get-user-pos-stores.service.ts:37-38` → `PosStore.depositDefaultPercent` (`features/sales/types/pos.types.ts:34`) | **Ningún archivo de `features/sales` lo lee** (verificado con `Grep`) |
| Cómo se arma el cobro | `features/sales/components/pos-page-content.tsx:272-282` (`handleCheckout`) abre el cobro con una fila `{ method, amount: total }` y `checkoutMode = selectedStore.defaultCheckoutMode`; `:285-287` re-sincroniza esa fila con `pricing.refresh().then(...)` → `resyncSinglePaymentRow(payments, total, fresh.totals.total)` (`features/sales/utils/resolve-pos-order-error.ts`), usando el arreglo `payments` **capturado al abrir** y solo si la fila tiene el total viejo | La fila siempre cubre el total, también en "Reservar" por defecto. **Con "Reservar" por defecto, ese resincronizado pisaría la seña** si el total cambia al abrir (ver 4.4, caso A) |
| Fila automática | `checkout-single-step.tsx:327-333`: si el modo pide pago, la lista está vacía y hay medios activos, crea una fila por el total completo con `singlePaymentRow` | Si la lista está vacía al entrar a "Reservar", esa fila nace **después** de la decisión de la precarga (ver 4.4, caso B) |
| Cambio de modo | Cuatro lugares: menú del selector `checkout-single-step.tsx:498` y las teclas `1/2/3` en `pos-checkout-form-content.tsx:493-495`; más el modo inicial de `pos-page-content.tsx:278` | Cambian `checkoutMode` sin tocar las filas |
| Filas de pago | `features/sales/hooks/use-surcharged-payment-rows.ts:67-74` (`singlePaymentRow(key)` = fila por el total + recargo del método) y `:77-95` (`updatePaymentRow`) | — |
| Servidor | `create-order-transaction.service.ts:491-509` y `check-pay-later-allowed.ts:30`: una reserva sin seña solo se acepta con `payLaterEnabled`; `order-creation.schema.ts:127-129`: cada pago exige `amount >= 0.01` | Ya acepta una seña parcial: **no hace falta tocar el servidor** |
| Lado cliente de la regla | `pos-checkout-form-content.tsx:238-242`: `needsDeposit` bloquea confirmar una reserva sin monto cuando `payLater` está apagado | — |
| Resincronizado tras un rechazo del servidor | `pos-checkout-form-content.tsx:405-419` (`PRICES_CHANGED` / `PROMO_ENDED`): `await pricing.refresh()` y `resyncSinglePaymentRow(values.payments, ...)` con las filas **capturadas** al confirmar; `CheckoutSingleStep` se remonta al volver (`:521-547`) | Pisa la seña re-propuesta con la seña vieja (ver 4.4, "Otros escritores", (a)). Se corrige leyendo las filas vigentes (D16) |
| "Un solo método" y elegir método con varias filas | `item-suffixes/payment-item.tsx:131-136` y `:243-247`: `setValues({ payments: [singlePaymentRow(key)] })` | Acción explícita del cajero: una fila por el total completo. El hook no la re-propone (ver 4.4, (b)) |

Veredicto (¿es chico?): **sí, sigue siendo chico**: cliente únicamente, cuatro archivos de código existentes (`pos-page-content.tsx`, `checkout-single-step.tsx`, `use-surcharged-payment-rows.ts`, `pos-checkout-form-content.tsx`, este último con tres líneas) y dos nuevos (una función pura y un hook). `resolvePosOrderErrorAction` y `resyncSinglePaymentRow` no cambian. No cambia el servidor, el esquema ni las acciones. Plan B (ocultar el campo) en la etapa 3.

### 2.5 Código muerto y textos a mano

| Qué | Dónde | Veredicto |
|---|---|---|
| `TaxRateCard` | `features/stores/components/settings/payments/tax-rate-card.tsx`; tipo `TaxRateCardProps` en `features/stores/types/components.ts:395-398`, **que `MinimumsTaxesCardProps` usa** (`:403`, `TaxRateCardProps['initialTaxRate']`) | Muerto: cero importadores. Al borrar el tipo, `initialTaxRate` pasa a `number`. Comentarios que lo nombran: `create-store.service.ts:70`, `create-store-form.types.ts:35` (se reescriben) |
| `LimitToggleRow` | `.../payments/limit-toggle-row.tsx`; `LimitToggleRowProps` (`components.ts:432-443`) | Muerto |
| `PaymentsBranchesSection` | `.../payments/payments-branches-section.tsx`; `PaymentsBranchesSectionProps` (`components.ts:458-461`) | Muerto. `BranchPaymentCard` **sigue vivo** (lo usa `payment-settings-card.tsx:28`) |
| `AlertCard` | `.../alerts/alert-card.tsx`; `AlertCardProps` (`components.ts:411-422`) | Muerto (`alert-settings-content.tsx` no lo usa) |
| `StoreCheckoutSettings.defaultFulfillmentType` | `schema.prisma:689` | Ningún `.ts` lo lee ni escribe: no hay código que borrar (solo la columna, que queda) |
| Textos a mano en Apariencia | `.../appearance/appearance-page-content.tsx:58,74,83` ("Nuevo tema", "Escritorio", "Móvil"); `store-themes-manager.tsx:70,77,96,100,111,121,132` (toasts y "Temas guardados"); `app/[locale]/(private)/stores/[subdomain]/settings/appearance/page.tsx:14-17` (`metadata` fijo) | Pasan a `store.settings.appearance.*` (el namespace existe en `es.json:2791`) |
| Textos a mano en WhatsApp | `features/whatsapp-bot/components/whatsapp-connect-card.tsx:57-110` (título, bajada, "Link directo", "Copiar link", "¡Copiado!", el `aria-label` y el contador con plural) | Pasan a `messages` con plural ICU |
| Legales | `app/.../settings/legal/page.tsx` y `store-legal-edit-form.tsx` | **Ya usan `useTranslations('store.settings.legal')`**: no tienen texto a mano. Los requisitos ya lo sacaron de la etapa de textos; sigue solo en el sidebar (nombre y atajo `L`). Ver 4.5 |

## 3. Modelo de datos

**No hay cambios.** Ni modelos, ni enums, ni índices, ni migración, ni `prisma generate`.

- `stores.is_enabled` **se conserva y se sigue leyendo y escribiendo** (freno de emergencia del equipo, 2.2). El nombre de la columna y del campo `Store.isEnabled` no cambian: lo que cambia es solo cómo se llama en la interfaz.
- `store_checkout_settings.default_fulfillment_type` queda en la base sin ningún lector. Se borra con una migración cuando exista R-02 (base de desarrollo separada de producción), porque el estándar exige migraciones aditivas hoy.
- Al crear tiendas nuevas la columna toma su valor por defecto (`true`, "operando"). El cierre de tienda sigue poniéndola en `false`.
- `onDelete`: no cambia nada.

## 4. Reglas del servidor

La única acción nueva es `updateStoreBasicInfoAction` (4.3). Todo lo demás de esta obra es interfaz o código que se borra. **Las reglas del servidor de `isEnabled` no cambian.**

### 4.1 `isEnabled` = "Pausar operaciones del equipo": qué hace hoy y qué se mantiene

- **`requireStoreAccessForAction` / `requireStoreAccessForActionBySubdomain`** (`require-store-access.service.ts:87,105`): sin cambios. Con `is_enabled = false` un no dueño recibe `STORE_ERROR_MESSAGES.DISABLED` en toda acción (cláusula `:121-123`, después del permiso, antes de `CLOSED`, `assertNotClosed` `:139-142`). El dueño nunca queda bloqueado. Los 112 llamadores de `requireStoreAccessForAction` se comportan igual. Este archivo **no se modifica** (ni los comentarios: ya dicen "disabled"; se acepta el desfasaje del nombre del código).
- **No afecta a la tienda online:** `storefrontEnabled` es otro campo (`schema.prisma`), y el storefront no lee `isEnabled` (verificado). La descripción del interruptor lo dice.
- **Cerrar la tienda** (`delete-store.data.ts:44`) sigue escribiendo `isEnabled: false`; con `deletedAt` la tienda ya está bloqueada por `CLOSED`.
- **Plan de carga rápida del POS** (`agent-os/specs/2026-12-01-pos-new-sale-fast-load/`): su `resolvePosStoreAccess` sigue atrapando `DISABLED`, y sus casos "tienda deshabilitada" (`spec.md:467,488`, `tasks.md:61,120,326`) **siguen siendo verdaderos**. No hay choque ni orden obligatorio entre los dos trabajos por este tema. Solo cambia el nombre en pantalla: en esos casos "deshabilitada" ahora se lee "pausada". Sugerencia (no bloqueante): cuando se toque ese plan, usar "con las operaciones del equipo en pausa".
- **Mensaje:** `errors.store.disabled` pasa a decir "Las operaciones del equipo están en pausa en esta tienda. Contactá al dueño para más información." (en: "Team operations are paused in this store. Contact the owner for more information."). Es solo texto.

### 4.2 `updateStoreGeneralSettingsAction`: sin cambios

Archivo: `features/stores/actions/update-store-general-settings.action.ts`. **No se modifica.** Sigue guardando `{ isEnabled, storefrontEnabled }` y registrando `STORE_STATUS_UPDATED` si cambia alguno.

- Permisos: solo dueño (`getOwnedStoreByIdData`, `:23`). Esto es **coherente** con la función: pausar y reactivar al equipo lo decide el dueño. Observación (pendiente, ver D13): la pantalla se muestra a quien tiene `can_manage_store` (`general/page.tsx:33`), pero esta acción y las otras diez de ajustes solo dejan guardar al dueño.
- La inversión de polaridad (D1) vive **solo en el componente**: `checked={!settings.isEnabled}` y, al cambiar, se guarda `isEnabled = !paused`. El servidor no se entera.
- Transacción/bloqueos: un solo `UPDATE` por id; último escribe gana, igual que hoy.
- **Riesgo anotado (revisión 2, hallazgo 6):** cada interruptor manda **los dos** valores (`{ ...next }`, `general-settings-content.tsx:30-48`). Una pestaña abierta antes que pausó al equipo en otra, al cambiar "Storefront habilitado", envía `isEnabled: true` y **reactiva al equipo sin avisar**. Ya pasaba con "habilitada"; ahora es un freno de emergencia y soltarlo en silencio pesa más. No se toca la acción en este trabajo; va a "Pendiente" (que la acción reciba solo el campo que cambió).

### 4.3 `updateStoreBasicInfoAction` (nueva, etapa 7)

Archivo nuevo: `features/stores/actions/update-store-basic-info.action.ts`. Análogos: `update-store-legal-content.action.ts` (forma: validar → `requireAuth` → guardia → `data` → `revalidatePath`) y el borrado `delete-store.data.ts` (la escritura re-afirma `deletedAt: null`).

- **Entrada (Yup)**, esquema nuevo `features/stores/schemas/update-store-basic-info.schema.ts`:
  ```ts
  export const updateStoreBasicInfoSchema = yup.object({
    storeId: yup.string().required(),
    name: storeBasicInfoSchema.fields.name,            // trim, 1-100
    description: storeBasicInfoSchema.fields.description, // trim, máx. 500, opcional
  })
  ```
  Reusa las claves `STORE_VALIDATION_KEYS.NAME_*` y `DESCRIPTION_MAX` (`store.schema.ts:5-17`) que ya existen en `messages`. El **subdominio no se acepta ni se edita** (`stripUnknown: true`).
- **Permisos:** `requireStoreAccessForAction(storeId, dbUser.id, 'can_manage_store')` (`require-store-access.service.ts:87`): dueño o empleado con `can_manage_store`; un extraño recibe `NOT_FOUND`, un empleado sin el permiso `NO_PERMISSION`, una tienda cerrada `CLOSED`. Es lo mismo que pide la página (`general/page.tsx:33`). **Decisión del usuario (D12/D13):** es la primera acción de ajustes de tienda que admite a un empleado con ese permiso; las otras 11 siguen solo-dueño y el desfasaje queda anotado como pendiente. Toca el modelo de permisos de empleados (zona compartida con Arturo): ver sección 11.
- **Validaciones de negocio:** descripción vacía se guarda como `null`. No hay unicidad del nombre (`Store.name` no es único; solo `subdomain` lo es, `schema.prisma:508`). Si no cambió nada, no se escribe ni se registra.
- **Transacción y bloqueos:** no hace falta transacción ni `FOR UPDATE`: es una sola escritura y no hay datos derivados. Para no resucitar una tienda cerrada en una carrera con el cierre, la escritura es `updateMany({ where: { id, deletedAt: null }, data: { name, description } })` y, si `count === 0`, lanza `STORE_ERROR_MESSAGES.CLOSED` (mismo patrón que `delete-store.data.ts:40-52`). Dos ediciones simultáneas: gana la última; no es un riesgo de integridad.
- **`data`:** `features/stores/data/update-store-basic-info.data.ts` (Prisma solo ahí; se exporta en `features/stores/data/index.ts`).
- **Efectos:** `fireLog({ userId, storeId, action: ACTIVITY_ACTIONS.STORE_UPDATED, entityType: ENTITY_TYPES.STORE, entityId, metadata: { changed: ['name' | 'description'] } })` (`STORE_UPDATED` ya existe en `activity-log.constants.ts:18` y tiene texto en `messages` `es.json:8518`; hoy nadie lo emite). `revalidatePath` de: `STORES_REVALIDATE_PATH` con `'layout'` (el encabezado de la tienda, la lista "Tus tiendas" y los títulos), `STORES_REVALIDATE_DASHBOARD_PATH`, y `/s/${subdomain}` con `'layout'` (la tienda pública lleva el nombre y la descripción; mismo patrón que `delete-store.action.ts:100`). El subdominio sale del `accessContext.store.subdomain` que devuelve la guardia.
- **Errores (claves):** `validation.store.name.required|min|max`, `validation.store.description.max`, `errors.store.noPermission`, `errors.store.notFound`, `errors.store.closed`. Éxito: clave nueva `success.store.basicInfoUpdated` en `STORE_SUCCESS_MESSAGES`.
- **Lectura para la pantalla (revisión 2, hallazgo 4):** `getStoreGeneralSettingsData` (`get-store-general-settings.data.ts:5-17`, hoy devuelve `GeneralSettingsFormState`) pasa a seleccionar también `name` y `description` y a devolver un **tipo nuevo** `StoreGeneralSettingsData = GeneralSettingsFormState & { name: string; description: string | null }` (en `general-settings.types.ts`). `GeneralSettingsFormState` sigue como está (`isEnabled`, `storefrontEnabled`). El formulario nuevo tiene su propio tipo (`StoreBasicInfoFormState = { name; description }`). **El fetcher pasa a cada componente solo lo suyo:** a `GeneralSettingsContent` únicamente `{ isEnabled, storefrontEnabled }` y a la tarjeta nueva únicamente `{ name, description }`. Así `handleToggle` (`{ storeId, ...next }`) nunca manda `name` ni `description` a `updateStoreGeneralSettingsAction`, y el contrato de `UpdateGeneralSettingsInput` no se ensucia.

### 4.4 Seña por defecto: sin acción nueva

Todo es cliente. El servidor valida igual que hoy (seña parcial aceptada, `amount >= 0.01`, `RESERVED_WITHOUT_DEPOSIT` solo con `payLaterEnabled` apagado, `create-order-transaction.service.ts:491-509`).

**Dos casos límite que el diseño tiene que cubrir** (hallazgo 2 de la revisión 1):

- **Caso A: "Reservar" por defecto y el total cambia al abrir el cobro.** `handleCheckout` (`pos-page-content.tsx:272-287`) deja el modo en `RESERVED` desde el principio (no hay transición de modo que dispare la precarga) y su `pricing.refresh().then(...)` re-sincroniza con el arreglo `payments` capturado. Con una sola fila por el total viejo, la mueve al total nuevo **completo**, pisando la seña. **Solución elegida:** el cambio se hace en el origen, en `pos-page-content.tsx`: (1) si el modo inicial es `RESERVED` y el `%` da una seña válida, la fila de apertura nace con `depositAmount(total, %)` (misma función pura que usa el hook) en vez del total; (2) la rama de `refresh().then(...)` pasa a llamar a `resyncOpeningPaymentRow(payments, oldTotal, newTotal, { mode, percent })` (nueva, en `calculate-deposit-prefill.ts`): si el modo inicial es `RESERVED` con seña, la fila solo se mueve si **seguía en la seña del total viejo** (se mueve a la seña del total nuevo); en cualquier otro caso, delega en `resyncSinglePaymentRow` sin cambios. `resyncSinglePaymentRow` y sus tests no se tocan. (3) El hook (`useDepositPrefill`) en su **primera corrida** con modo `RESERVED` **no propone nada**: solo adopta la fila actual como "última propuesta" si es igual a la seña del total vigente, así no hay dos escritores contra el mismo valor. Los dos caminos convergen en la seña del total nuevo, con o sin recargo; si es plana, el hook la adopta. (Revisión 3, hallazgo 2: el `.then` escribe con las filas **capturadas** y monto plano, así que no se afirma que "escribe el mismo monto".) Por eso, en las corridas que **no** son la primera, si el total cambió y la fila ya es igual a `depositAmount(total vigente, %)` (tolerancia de 0,005, con o sin recargo), el hook la **adopta** como última propuesta y **no escribe**; así no la toma por editada a mano y un segundo cambio de total se vuelve a proponer. Test: fila 330 plana, total 1100, última propuesta 300: no escribe y la propuesta pasa a 330. Alternativa descartada: convertir `setValues` en funcional en `handleCheckout` (cambia la firma del formulario en toda la pantalla).
- **Caso B: se entra a "Reservar" con la lista de pagos vacía** (por ejemplo, el cajero borró la fila estando en "Pagar después", o los medios de la sucursal todavía están cargando, tema del plan de carga rápida). El hook, al entrar a `RESERVED` con **cero filas**, no propone nada pero deja una marca interna `pendingEntry`. Mientras la marca está puesta, cada corrida mira las filas: cero filas → espera; **exactamente una fila igual al total completo** (la que acaba de crear la fila automática de `checkout-single-step.tsx:328-333`) → la reemplaza por la seña, y apaga la marca; cualquier otra cosa (varias filas, monto distinto) → apaga la marca sin tocar nada. La marca también se apaga al salir de `RESERVED`. Si no hay medios activos, la lista sigue vacía y no pasa nada (como hoy).

**Regla de comparación de montos (revisión 2, hallazgo 2).** La fila que arma `handleCheckout` vale el total **plano** (`total.toFixed(2)`, `pos-page-content.tsx:276`); la fila automática de `checkout-single-step.tsx:328-333` y `singlePaymentRow` valen `total + recargo del método` (`use-surcharged-payment-rows.ts:67-74`). Por eso, en toda la lógica de la seña ("igual al total completo", "igual a la seña", "igual a la última propuesta"), la comparación es **con tolerancia de 0,005 contra el monto sin recargo y contra el monto con el recargo del método de esa fila** (`amountToCover(key, base)`); alcanza con que coincida una de las dos. Efectos: (1) la fila de apertura (plana) se adopta en la primera corrida aunque el método tenga recargo; (2) el caso B reconoce la fila automática (con recargo) como "el total completo"; (3) al salir de "Reservar" la fila vuelve al total aunque haya nacido plana. Lo que el hook **escribe** siempre lleva el recargo del método (`singlePaymentRow(key, base)`); solo `handleCheckout` y `resyncOpeningPaymentRow` escriben montos planos, porque son los que ya escriben así hoy.

**Otros escritores de las filas de pago (revisión 2, hallazgo 1).** `values.payments` no tiene solo los tres escritores de arriba (`handleCheckout`, el auto-init `:328-333` y el hook). Se recorrieron todos los que hay en `features/sales/components/checkout-form/`:

- **(a) Resincronizado tras `PRICES_CHANGED` / `PROMO_ENDED`** (`pos-checkout-form-content.tsx:405-419`). El `handleComplete` es un `useCallback` que captura `values`. Si el servidor rechaza, hace `setShowConfirm(false)`, `await pricing.refresh()` y recién entonces escribe `resyncSinglePaymentRow(values.payments, ...)` con las filas **capturadas al confirmar** (viejas). Como `CheckoutSingleStep` es un ternario con `CheckoutConfirmView` (`:521-547`), al volver a mostrarse el formulario el paso **se remonta** y el hook arranca de cero. Secuencia con una seña en `RESERVED`, total 1000 → 1100 y 30 %: (1) remonte con el total viejo: la primera corrida adopta la fila 300 (= seña del total vigente); (2) `refresh` termina, el total pasa a 1100 y el hook re-propone 330; (3) la continuación del `await` escribe las filas capturadas (300): `resyncSinglePaymentRow` las devuelve tal cual porque la fila no vale el total viejo, así que **pisa 330 con 300**. El total ya no cambia, el hook no vuelve a proponer, y además ve una fila distinta de su última propuesta (la toma por editada a mano): queda la seña vieja sobre el total nuevo. El monto es válido para el servidor, así que nadie lo frena.
  - **Solución elegida (D16): corregir la causa, que es la escritura con filas viejas.** En `pos-checkout-form-content.tsx` se agrega una ref `paymentsRef` que se actualiza en un `useEffect` (o `useLayoutEffect`) sin lista de dependencias o con `[values.payments]`, **no** escribiéndola en el render (la regla `react-hooks/refs` está activa en `eslint.config.mjs`; no se usa `eslint-disable`; la continuación corre después de una llamada de red, así que el efecto ya se ejecutó) y la continuación (`:411-418`) lee `paymentsRef.current` (las filas **vigentes** después del `await`) en lugar de `values.payments`, tanto para calcular el recargo (`row`) como para `resyncSinglePaymentRow`. El total viejo (`orderTotal + surchargeTotal`) sigue siendo el capturado: es contra el que hay que detectar "la fila todavía vale el total que el servidor rechazó". Con eso, la continuación solo mueve una fila que **todavía** vale el total viejo: si el hook ya la pasó a 330, no coincide y se deja; si el hook todavía no corrió, la fila (300) tampoco coincide con el total viejo y se deja, y el hook la re-propone cuando llega el total nuevo. El resultado es el mismo en cualquier orden. En `PAID` (sin hook activo) las filas vigentes son las mismas que las capturadas, así que el comportamiento de hoy no cambia.
  - **Alternativa descartada: que solo el hook cubra el caso.** El hook no puede deshacer una escritura vieja: después de que la continuación pisa 330 con 300, la fila es distinta de la última propuesta y el hook la tiene que tratar como editada por el cajero (si no, pisaría ediciones reales). Habría que depender del orden de las escrituras, que es justo lo que se quiere evitar. Costo de la solución elegida: un archivo más (`pos-checkout-form-content.tsx`, zona de Horacio, cambio de tres líneas) y que el plan de carga rápida del POS tiene que rebasar sobre él si lo toca.
  - El hook sigue necesitando su regla de "primera corrida adopta la fila si es la seña del total vigente": es lo que le permite re-proponer después del remonte (tests de remonte en la sección 9).
- **(b) Elegir un método con varias filas y "Un solo método"** (`item-suffixes/payment-item.tsx:131-136` y `:243-247`). Ambos hacen `setValues({ payments: [singlePaymentRow(key)] })`: una fila por el **total completo** (con recargo), también en `RESERVED`. Es una acción explícita del cajero y **no se pelea**. Qué hace el hook ahí: nada. Solo actúa cuando cambian el modo, el total o hay `pendingEntry`; el cambio de filas por sí solo no lo dispara, y la marca `pendingEntry` solo está encendida si se entró a "Reservar" con la lista vacía. Qué pasa después: la fila queda en el total completo en `RESERVED` (el servidor lo acepta: una seña del 100 %). Si el cajero vuelve a "Pagar", la fila vale el total y el hook ve que no es su última propuesta: no la toca, queda balanceada. Si vuelve a "Reservar", la fila vale el total completo y el hook la reemplaza por la seña (regla de entrada). Con una sola fila, elegir otro método en `payment-item.tsx:132` (`updatePaymentRow(id, { key })`) cambia el método y no el modo ni el total: el hook no actúa; la comparación con tolerancia con y sin recargo (arriba) hace que la fila siga reconocida como la propuesta.
- **(c) Efecto de recarga de métodos** (`pos-checkout-form-content.tsx:146-189`, revisión 3, hallazgo 4). Al terminar la carga hace `setValues({ payments: values.payments.map(...) })` con las filas del render en que arrancó, solo si alguna fila usa un método que ya no se ofrece; se repite con `methodsReloadKey` (sube con `PAYMENT_METHOD_NOT_ENABLED`, `PAY_LATER_NOT_ENABLED`, `RESERVATION_DEPOSIT_REQUIRED` y `SURCHARGE_CHANGED`, `resolve-pos-order-error.ts:7-15`). Conserva el monto de cada fila, así que solo puede pisar una seña que el hook haya escrito mientras la carga estaba en vuelo: riesgo bajo. **No se arregla acá.** El plan `2026-12-01-pos-new-sale-fast-load` (etapa 8b) reescribe ese mismo efecto; al leer `paymentsRef.current` en el reescrito queda cubierto. Se verifica al empezar la etapa 3 qué haya mergeado ese plan.
- Los demás escritores no tocan el monto de forma que afecte a la seña: agregar y quitar filas, editar un monto y el reparto (`use-surcharged-payment-rows.ts:77-95`) son acciones del cajero y cuentan como "edición" (varias filas o monto distinto de la última propuesta: el hook no toca nada); el `reset()` al terminar la venta vacía el formulario y el hook arranca limpio en el próximo cobro.

**Qué pasa con `payLaterEnabled` activo (decisión D4):** la precarga se hace **siempre** que se elige "Reservar", con o sin "Pagar después":
- `payLaterEnabled` apagado: la seña es obligatoria (`needsDeposit`, `pos-checkout-form-content.tsx:238`); la precarga le ahorra al cajero tipear el monto y lo deja en un valor válido.
- `payLaterEnabled` activo: la seña es opcional; la precarga es solo la propuesta del local, que el cajero puede cambiar. El % configurado es "lo que normalmente se cobra de seña", sin importar si además se permite reservar sin seña.
- Porcentaje 0 (o una seña calculada menor a 0,01): **no se precarga nada** y el cobro queda como hoy (una fila por el total). Una fila de 0,00 no pasaría el servidor (`min(0.01)`) y 0 % no es una seña.

### 4.5 Lo que no necesita servidor

- Redirección de `/settings`, página `shipping`, tarjeta de MP, grupos del sidebar, textos: interfaz.
- Legales: la pantalla ya usa `messages`. La acción `updateStoreLegalContentAction` es solo dueño y no se toca.

## 5. Cambios en código existente

Se listan por etapa de `tasks.md`. "Escriben pagos, reembolsos u órdenes": **ninguno de estos cambios toca esos caminos** (no se modifica ningún servicio de `features/sales`, ni de reembolsos, ni de cajas). La única pieza del POS que cambia es la precarga del monto de la fila de pago en el cliente (etapa 3), que no cambia lo que se envía: el servidor recibe las mismas filas con montos distintos.

| Etapa | Archivo | Cambio | Por qué |
|---|---|---|---|
| 1 | `features/stores/components/settings/payments/tax-rate-card.tsx`, `limit-toggle-row.tsx`, `payments-branches-section.tsx`, `features/stores/components/settings/alerts/alert-card.tsx` | Se borran | Sin usos (verificado con `Grep`) |
| 1 | `features/stores/types/components.ts:395-404,411-422,432-443,458-461` | Se borran `TaxRateCardProps`, `AlertCardProps`, `LimitToggleRowProps`, `PaymentsBranchesSectionProps`; en `MinimumsTaxesCardProps` `initialTaxRate: number` | `MinimumsTaxesCardProps` indexaba `TaxRateCardProps` |
| 1 | `features/stores/services/create-store.service.ts:70`, `features/stores/types/create-store-form.types.ts:35` | Comentario: "igual que `MinimumsTaxesCard`" | Referencian el componente borrado |
| 2 | `features/stores/components/settings/general/general-settings-content.tsx:50-96`, `general-settings-skeleton.tsx:28-35` | El ítem "Tienda habilitada" pasa a "Pausar operaciones del equipo" con polaridad invertida en pantalla (D1); claves `isEnabled.*` → `pauseTeam.*`; título y bajada de la tarjeta "Acceso a la tienda" reescritos | Decisión del usuario |
| 2 | `features/stores/components/store-card.tsx:195-199,287-291` (**solo el código vivo**), `features/stores/components/store-header-visual.tsx:154-160` | Misma condición `!store.isEnabled`; textos y claves `disabledBadge`/`disabledTooltip` → `pausedBadge`/`pausedTooltip` (rutas completas en 2.2); la insignia compacta usa la inicial de `pausedBadge` ("P") para no repetir la "E" de "empleado" | Coherencia de nombre |
| 2 | `messages/es.json`, `messages/en.json` | Textos nuevos de 6.2: `store.settings.general.pauseTeam.*`, `general.title|description`, `access.description`, `store.header.pausedTooltip|pausedBadge`, `store.storeCard.pausedBadge|pausedTooltip`, y el **texto** de `errors.store.disabled` | Renombre |
| 2 | `require-store-access.service.ts`, `delete-store.*`, `get-store-layout-data.action.ts`, `types/store.ts`, tipos/`data`/acción de general-settings, `check-store-access.test.ts` | **No se tocan** | `isEnabled` se conserva |
| 3 | `features/sales/utils/calculate-deposit-prefill.ts` (nuevo) | Funciones puras: `depositAmount(total, percent)`, `calculateDepositPrefill(...)` (hook) y `resyncOpeningPaymentRow(...)` (apertura, caso A) | Lógica testeable sin React |
| 3 | `features/sales/hooks/use-deposit-prefill.ts` (nuevo) | Efecto que aplica la función cuando cambia `checkoutMode`, el total o las filas; guarda en refs el modo anterior, la última propuesta y `pendingEntry` (caso B) | Un solo lugar para los cuatro caminos que cambian el modo |
| 3 | `features/sales/hooks/use-surcharged-payment-rows.ts:67-74` | `singlePaymentRow(key, base = orderTotal)` | Para armar la fila de seña con el recargo del método |
| 3 | `features/sales/components/checkout-form/steps/checkout-single-step.tsx:94-102` | Llama a `useDepositPrefill` con `selectedStore?.depositDefaultPercent` | Conecta el dato que ya llega |
| 3 | `features/sales/components/pos-page-content.tsx:272-287` (`handleCheckout`) | La fila de apertura nace con la seña si el modo inicial es `RESERVED`; el `.then` del `refresh` usa `resyncOpeningPaymentRow` en lugar de `resyncSinglePaymentRow` | Caso A (4.4) |
| 3 | `features/sales/components/checkout-form/pos-checkout-form-content.tsx:405-419` (**zona de Horacio**) | Ref `paymentsRef` (se actualiza en un `useEffect`, no en el render); la continuación del `PRICES_CHANGED`/`PROMO_ENDED` lee `paymentsRef.current` en lugar de `values.payments` (recargo y `resyncSinglePaymentRow`); el total viejo sigue siendo el capturado | Evita pisar la seña re-propuesta tras el remonte del paso (4.4, "Otros escritores" (a), D16) |
| 3 | `features/sales/components/checkout-form/item-suffixes/payment-item.tsx:131-136,243-247` | **Sin cambios** (solo documentado: el hook no re-propone, 4.4 (b)) | Acción explícita del cajero |
| 3 | `messages` (`store.settings.pos.checkout.depositPercent.description`, `es.json:2979-2982`) | Texto: "Porcentaje del total que se propone como seña al reservar. Se puede cambiar en cada venta." | Hoy dice "se cobra" |
| 4 | `features/global/types/sidebar-nav.types.ts` | `NavBtn.group?: string` | Requisito 4 |
| 4 | `features/global/components/section-side-nav/section-side-nav.tsx:66-72` | Dibuja el encabezado o el separador cuando cambia `group` | Ídem |
| 4 | `features/global/components/section-side-nav/section-side-nav-group-heading.tsx` (nuevo) | Rótulo chico (expandido) o separador fino (riel) | Ídem |
| 5 | `app/.../settings/payments/page.tsx:39-58` | Agrega arriba `PaymentsMercadoPagoConnectSection` y deja medios de pago + plazos | Requisito 7 |
| 5 | `app/.../settings/payments/mp-account/page.tsx:25-70` | Sin la tarjeta de conexión; con "Volver a Cobros" y aviso si no está conectado | Requisito 7 |
| 5 | `features/stores/components/create-branch-form/payment-method-config-dialog.tsx:161` | El enlace "Conectar" va a `settings/payments` | La conexión se mudó |
| 6a | `features/stores/constants/routes.ts:4-12` | `SHIPPING: 'shipping'` | Requisito 5 |
| 6a | `app/.../settings/page.tsx` (nuevo) | Redirección a `settings/general` | Requisito 8 |
| 6a | `app/.../settings/shipping/page.tsx` (nuevo) | Página con envío y mínimos/impuesto (por ahora **también** siguen en Cobros; ver 8) | Requisito 6 |
| 6a | `features/stores/providers/payments-accordion-provider.tsx:8-13` | `initialSection` opcional | La página nueva abre "Envío" |
| 6a | `messages` | `store.settings.shipping.title|description` (la página los necesita) | — |
| 6b | `app/.../settings/payments/page.tsx` | Sale envío y mínimos/impuesto (ya viven en `shipping`) | Requisito 6 |
| 6b | N1, N4, N5, N6, N7, N8, N9, N10, N11, N13 de la sección 2.1 | Mapa nuevo (sección 6.1), a mano en cada copia; N9 y N10 también se **reordenan** | Requisito 5 |
| 7 | `features/stores/actions/update-store-basic-info.action.ts`, `data/update-store-basic-info.data.ts`, `schemas/update-store-basic-info.schema.ts` (nuevos), `data/index.ts`, `get-store-general-settings.data.ts` (devuelve el tipo nuevo `StoreGeneralSettingsData`), `general-settings.types.ts`, `general-settings-fetcher.tsx` (pasa a cada componente solo lo suyo), `general-settings-skeleton.tsx`, `constants/messages.ts` | Edición de nombre y descripción | Requisito 9 |
| 8 | `appearance-page-content.tsx`, `store-themes-manager.tsx`, `appearance/page.tsx`, `features/whatsapp-bot/components/whatsapp-connect-card.tsx`, `messages` | Textos a `messages` | Requisito 10 |
| 9 | `agent-os/refactor-log.md`, `docs/` | Documentación. Se anota (sin tocar) que `store.disabledScreen` (`es.json:1759-1763`, "Esta tienda está deshabilitada") y `features/stores/components/store-disabled-screen.tsx` son código y texto muertos con el nombre viejo: el componente no tiene importadores (verificado con `Grep`) | Requisito 13 |

Otras observaciones (no se arreglan acá, van como hallazgo):
- `features/stores/components/settings/general/general-settings-fetcher.tsx:9,20-23` usa `prisma` directo en un componente (viola "Prisma solo en `*.data.ts`"). Se deja; si la etapa 7 toca ese archivo, la lectura de `ownerId`/`subdomain` puede salir del `accessContext` ya cacheado, pero no es parte del pedido.
- `update-store-general-settings.action.ts` no valida su entrada con Yup. Se anota; no se agrega en este trabajo.

## 6. Interfaz

Antes de implementar, leer `agent-os/refactor-log.md` (sin cambios de catálogo global salvo lo que se anota en la etapa 9).

### 6.1 Mapa del sidebar de Configuración

| Grupo (`group`) | Entrada | Ruta (no cambia) | Atajo | Ícono (ya importado en `store-admin-sidebar.constants.tsx`) | Etiqueta es / en |
|---|---|---|---|---|---|
| `groupStore` "Tienda" / "Store" | General | `settings/general` | G | `SlidersHorizontal` | General / General |
| | Apariencia | `settings/appearance` | V | `Palette` | Apariencia / Appearance |
| | Legales | `settings/legal` | L | `ScrollText` | Legales / Legal |
| `groupSales` "Ventas" / "Sales" | Cobros | `settings/payments` (activa también en `payments/mp-account`) | C | `CreditCard` | Cobros / Payments |
| | Envíos y límites | `settings/shipping` (nueva) | E | `Truck` (ya importado) | Envíos y límites / Shipping and limits |
| | Punto de venta | `settings/pos` | O | `MonitorSmartphone` | Punto de venta / Point of sale |
| `groupNotices` "Avisos" / "Notices" | Alertas | `settings/alerts` | Q | `Bell` | Alertas / Alerts |
| `''` (sin rótulo: solo separador) | Zona de peligro | `settings/danger` | Z | `Trash2` | Zona de peligro / Danger zone |

- Sale "Cuenta MP" (`SiMercadopago` sigue importado donde corresponde; el import se quita de `store-admin-sidebar.constants.tsx` si queda sin uso).
- Atajos: valen solo dentro de Configuración (`activeTab === 1`). `K` desaparece. `E` es nuevo y **no choca** con el `E` de vencimientos (`provider:178-182` solo responde en `products` y en el contexto de Mi tienda).
- **Una sola fuente, sin objeto nuevo:** `getSubNavButtons` sigue siendo la fuente de las entradas (requisito 5). `STORE_SETTINGS_SECTIONS` (`routes.ts`) gana la clave `SHIPPING`. Los atajos **no** se centralizan en un objeto nuevo (`features/global/constants/keyboard-shortcuts.ts` hoy no importa nada de otras features y no debe pasar a depender de `features/stores`): las listas a mano (proveedor, barra de abajo, ayuda) se editan una por una. Contra el desvío, un test fija la lista esperada **dentro del test** (`['G','V','L','C','E','O','Q','Z']` en ese orden) y la compara con `getSubNavButtons`, con `storeSettingsShortcuts` y con la lista de ayuda de `conditionText: 'conditions.tabSettings'` (etapa 6b).
- `NavBtn.group`: cadena. Regla: el encabezado se dibuja en la primera fila cuyo `group` es distinto del de la fila anterior y no es `undefined`. `''` dibuja solo el separador. Como el encabezado sale de "cambió el grupo" (y no de "el primer ítem del grupo"), si un filtro de permisos quita la primera entrada de un grupo el encabezado sigue apareciendo en la siguiente. Todas las entradas de Configuración llevan `group`.
- Riel colapsado: encabezado no se muestra; en su lugar una línea fina (`border-t`) antes de cada grupo salvo el primero. Barra móvil: ignora `group` (`floating-nav-store.config.tsx:127-134` solo copia campos sueltos).
- Perfil (`ProfileSideNav`) no pasa `group`: no cambia.

### 6.2 Pantallas

| Pantalla | Componentes globales | Estados |
|---|---|---|
| General | `BaseCard`/`BaseCardHeader`/`BaseCardContent`, `Item`, `SwitchField`; dos interruptores en la tarjeta "Acceso": "Pausar operaciones del equipo" y "Storefront habilitado"; nueva tarjeta "Datos de la tienda" (etapa 7) con `InputField` (`as="textarea"` para la descripción), `Button` | Cargando: `GeneralSettingsSkeleton` (con la tarjeta nueva); error: aviso con `toast.error`; el botón se muestra solo si hay cambios (patrón de `pos-checkout-card.tsx:61-65`, con `data-settings-save` para que Ctrl+S funcione) |
| Cobros | Lo de hoy + `PaymentsMercadoPagoConnectSection` arriba (con el `MercadoPagoConnectSkeleton` de fallback, ya existente) | Para no dueños: el aviso "solo dueño" que ya devuelve la sección |
| Envíos y límites | `ShippingSettingsCard`, `MinimumsTaxesCard` dentro de `PaymentsAccordionProvider initialSection="shipping"`; skeletons existentes (`PaymentsShippingSettingsSkeleton`, `PaymentsMinimumsTaxesSkeleton`) | `StoreAccessDenied` sin permiso |
| `mp-account` | Lo de hoy sin la tarjeta; `Button asChild variant="link"` con `Link` "Volver a Cobros" | No conectado: `BaseSurface variant="warning"` con el texto y el enlace a Cobros |
| Apariencia / WhatsApp | Los que ya usan | Sin cambios visuales |

**Textos de "Pausar operaciones del equipo" (etapa 2).** Se escriben en la misma pasada en es y en, y las claves viejas se renombran (no quedan huérfanas):

| Clave (ruta completa) | es | en |
|---|---|---|
| `store.settings.general.pauseTeam.label` (antes `isEnabled.label`) | Pausar operaciones del equipo | Pause team operations |
| `store.settings.general.pauseTeam.description` (antes `isEnabled.description`) | Frena de inmediato lo que hacen tus empleados en esta tienda (ventas, stock, caja y el resto). Vos seguís operando con normalidad y la tienda online no se ve afectada. | Immediately stops what your employees can do in this store (sales, stock, cash register and the rest). You keep working as usual and the online store is not affected. |
| `store.settings.general.description` (hoy: "Administrá la disponibilidad de tu tienda y el acceso al storefront") | Controlá qué puede hacer tu equipo y si tu storefront está visible | Control what your team can do and whether your storefront is visible |
| `store.settings.general.access.description` (hoy: "Acá administrás el acceso a tu tienda y a tu storefront.") | Pausá al equipo en una emergencia o ocultá el storefront a tus clientes. | Pause your team in an emergency or hide the storefront from your customers. |
| `store.header.pausedBadge` (antes `disabledBadge`: "deshabilitada") | pausada | paused |
| `store.header.pausedTooltip` (antes `disabledTooltip`) | Las operaciones del equipo están en pausa. Vos seguís operando; reactivalas en Configuración › General. | Team operations are paused. You can keep working; resume them in Settings › General. |
| `store.storeCard.pausedBadge` (antes `disabledBadge`: "Deshabilitada") | Pausada | Paused |
| `store.storeCard.pausedTooltip` (nueva) | Operaciones del equipo en pausa | Team operations paused |
| `errors.store.disabled` (**solo el texto**; la clave queda) | Las operaciones del equipo están en pausa en esta tienda. Contactá al dueño para más información. | Team operations are paused in this store. Contact the owner for more information. |

(Para la insignia compacta de `store-card.tsx:196-197`, el tooltip pasa a `pausedTooltip` y la letra visible sale de `pausedBadge`: "P". Con "Deshabilitada" era "D"; con "En pausa" habría sido "E" y chocaría con la "E" de "Employee/Empleado".)

Textos nuevos del resto (es/en, junto a su clave hermana más cercana): `store.sidebar.shipping|groupStore|groupSales|groupNotices` (y se renombran `payments`, `pos`, `legal`, `danger`; sale `mpAccount`), `store.settings.shipping.title|description`, `store.settings.general.basicInfo.*` (título, descripción, `nameLabel`, `descriptionLabel`, `save`, `saveSuccess`, `saveError`), `store.storePageHeader.settingsShipping|settingsLegal` (y renombrados), `shortcuts.store.settingsShipping`, `store.marketplace.accountDashboard.backToPayments|notConnected|goToPayments`, `store.settings.appearance.*` y `store.settings.general.whatsapp.*`.

**Nombres viejos de "Caja / POS" que hay que limpiar** (en la etapa 6b, no solo las claves de menú):

| Dónde | Hoy | Pasa a |
|---|---|---|
| `store.sidebar.pos` (`es.json:2645`, `en.json:2641`) | Caja / POS · POS / Register | Punto de venta · Point of sale |
| `store.storePageHeader.settingsPos` (`es.json:2774`, `en.json:2765`) | ídem | ídem |
| `store.settings.pos.title` (`es.json:2953`, `en.json:2944`; título de la pantalla) | ídem | ídem |
| `store.cashRegisters.list.mode.configuredIn` (`es.json:2629`, `en.json:2625`) | "Se cambia en Configuración › Caja / POS y vale para todas las sucursales." / "Change it in Settings › POS / Register. It applies to every branch." | "…Configuración › Punto de venta…" / "…Settings › Point of sale…" |
| `store.analytics.channels.POS` (`es.json:3760`) | Caja / POS | **No se toca**: es el nombre del canal de venta en analíticas, no de la pantalla |
| `docs/`, `agent-os/refactor-log.md` | Ninguna aparición de "Caja / POS" en `docs/`; `refactor-log.md:233` dice "Caja/POS" en una fila histórica | Sin trabajo (el historial no se reescribe) |

Los nombres de sección deben coincidir en cuatro familias de claves: `store.sidebar` (sidebar y barra móvil), `store.storePageHeader` (título y miga de pan), `shortcuts.store` (ayuda de atajos) y `store.settings.<pantalla>.title`. La etapa 6 las actualiza juntas.

### 6.3 Atajos de teclado

Settings: `G, V, L, C, E, O, Q, Z`; `Ctrl+S` guarda la tarjeta con `data-settings-save`. La tarjeta nueva de General lleva ese atributo en su botón. Los interruptores de "Acceso" guardan al instante, como hoy. No se agrega ningún atajo fuera de Configuración. En el cobro del POS no se agregan teclas: la precarga corre cuando se cambia de modo con las teclas `1/2/3` o con el menú (`M`).

## 7. Permisos

| Acción / pantalla | Permiso | Dónde se hace cumplir |
|---|---|---|
| Ver cualquier pantalla de Configuración (General, Cobros, Envíos y límites, Apariencia, Legales, POS, Alertas) | Dueño o `can_manage_store` | La página (`checkStoreAccess` o el chequeo manual de `general/page.tsx:33`); la barra solo muestra la sección con `can_manage_store` (`store-section-nav.ts:23`) |
| Ver `mp-account` | Solo dueño (`mp-account/page.tsx:32`) | Sin cambios |
| Ver la tarjeta de MP en Cobros | Quien ve Cobros; el dueño ve la conexión, el resto ve el aviso de solo dueño | `PaymentsMercadoPagoConnectSection` (`isOwner`) |
| Zona de peligro (y su entrada del menú) | Solo dueño | `store-section-nav.ts:122` y la página |
| Editar nombre y descripción | Dueño o `can_manage_store` (decisión del usuario) | `requireStoreAccessForAction(..., 'can_manage_store')` |
| Pausar / reactivar operaciones del equipo, y `storefrontEnabled` | Solo dueño (sin cambios) | `updateStoreGeneralSettingsAction` con `getOwnedStoreByIdData`. Que sea solo dueño es lo correcto para la pausa: un empleado no puede des-pausarse |
| Las otras 10 acciones de ajustes existentes (con la de arriba suman las 11 que son solo-dueño) | Solo dueño (sin cambios) | Cada acción con `getOwnedStoreByIdData`. **Desfasaje pendiente:** la pantalla se muestra a quien tiene `can_manage_store`; guardar falla para el empleado. Anotado en "Pendiente" (D13) |
| Precarga de seña | Ninguno: es una propuesta en la pantalla de cobro | — |

## 8. Sin conexión, concurrencia y casos borde

| Caso | Qué pasa | Dónde se maneja |
|---|---|---|
| Tienda con las operaciones del equipo en pausa (`is_enabled = false`, sin cerrar) | Los empleados reciben `errors.store.disabled` (ahora "en pausa") en toda acción; el dueño sigue operando; la tienda online sigue abierta; la tarjeta y el encabezado muestran "Pausada" | `assertActionAccess` (sin cambios), 4.1 |
| El dueño enciende el interruptor "Pausar" y falla el guardado | El interruptor vuelve a su estado anterior y sale `saveError`; no queda en pausa a medias | `handleToggle` (`setSettings(settings)` al fallar) |
| Interruptor "Pausar" y polaridad | Encendido = **en pausa** (`isEnabled = false`); apagado = operando (`isEnabled = true`). Los datos viejos se leen bien: una tienda que estaba "habilitada" aparece con el interruptor apagado | `general-settings-content.tsx` (D1), test de componente |
| Se pausa el equipo con un empleado en medio de una venta del POS | Su próxima acción de servidor (por ejemplo crear la orden) falla con `errors.store.disabled`. Es el comportamiento de hoy; esta obra no toca el servidor ni la sincronización sin conexión | Sin cambios (servidor) |
| Tienda cerrada | Igual que hoy: `NOT_FOUND` en el layout y `CLOSED` en las acciones | `get-store-layout-data.action.ts:27`, `assertNotClosed` |
| Cierre de tienda en carrera con la edición de nombre | La edición no resucita la tienda: `updateMany` con `deletedAt: null`, `count 0` → `CLOSED` | `update-store-basic-info.data.ts` |
| Dos personas editan nombre/descripción | Gana la última; los dos ven el valor guardado al recargar | Sin bloqueo (4.3) |
| Nombre vacío o de más de 100 caracteres | Se rechaza con la clave `validation.store.name.*`; el formulario lo marca antes de enviar | Esquema y formulario |
| Descripción vacía | Se guarda `null` y el encabezado muestra "Sin descripción" | Servidor (4.3); `store-header-visual.tsx:163` |
| Entrar a `/settings` | Redirige a `/settings/general` | `settings/page.tsx` |
| Entrar a una ruta vieja (`settings/payments/mp-account`) | Sigue existiendo (saldo y pagos); desde ahí se vuelve a Cobros | `mp-account/page.tsx` |
| Volver del OAuth de Mercado Pago | Cae en `settings/payments?mp_connected=1` donde ahora está la tarjeta que muestra el aviso | `mercadopago-connect-card.tsx:36-48`, `callback/route.ts:27` |
| Empleado con `can_manage_store` en Cobros | Ve el aviso "solo dueño" en lugar de la conexión | `PaymentsMercadoPagoConnectSection` |
| Entre las etapas 6a y 6b | Envío y mínimos/impuesto viven en **las dos** pantallas (Cobros y Envíos y límites); guardan en los mismos datos. No se pierde ningún acceso | Orden de etapas (tasks.md) |
| Empleado con `can_manage_store` edita nombre/descripción y las demás tarjetas de General | Nombre y descripción guarda; los interruptores de acceso fallan al guardar (solo dueño; desfasaje pendiente D13) | `update-store-basic-info.action.ts` vs `update-store-general-settings.action.ts` |
| Empleado (no dueño) y la entrada del menú "Zona de peligro" | No se ve; la página también lo rechaza | `store-section-nav.ts:122` |
| Seña: el total cambia (el servidor recalcula al abrir el cobro) | Si la fila sigue con el monto que propuso la precarga, se re-propone sobre el total nuevo; si el cajero la editó, no se toca | `calculate-deposit-prefill.ts` |
| **Seña, caso A:** "Reservar" es el modo por defecto y el total cambia al abrir el cobro | La fila de apertura ya nace con la seña; el `refresh` la mueve a la seña del total nuevo (no al total completo); el hook en su primera corrida solo adopta la fila | `pos-page-content.tsx` + `resyncOpeningPaymentRow` (4.4) |
| **Seña, caso B:** se entra a "Reservar" con la lista de pagos vacía (cajero borró la fila, o medios cargando) | El hook espera (`pendingEntry`); cuando la fila automática crea una fila por el total completo, la cambia por la seña; si el cajero ya armó otra cosa, no toca nada | `use-deposit-prefill.ts` + `calculateDepositPrefill` (4.4) |
| Seña: el cajero vuelve de "Reservar" a "Pagar" | Si la fila sigue con la seña propuesta, vuelve al total completo; si la editó, no se toca (queda desbalanceada y el botón pide corregir, como hoy) | Ídem |
| Seña con más de una fila de pago | No se toca (el cajero ya armó el pago a mano) | Ídem |
| Seña con recargo por método | La fila propone `base + recargo(base)`, igual que `singlePaymentRow` hoy. Las comparaciones ("es el total", "es la seña", "es mi última propuesta") usan tolerancia 0,005 contra el monto con y sin recargo del método de la fila; la fila de apertura (plana) se adopta igual | `useSurchargedPaymentRows`, `calculate-deposit-prefill.ts` (4.4, regla de comparación) |
| **Seña: rechazo `PRICES_CHANGED`/`PROMO_ENDED` con el cobro en "Reservar"** | Al volver de la confirmación, `CheckoutSingleStep` se remonta; el hook adopta la fila (seña vieja) y re-propone la del total nuevo; la continuación del rechazo usa las filas **vigentes** y no pisa nada. Si el cajero había editado el monto, el hook no lo adopta y no se re-propone | `pos-checkout-form-content.tsx` (`paymentsRef`) + hook (4.4 (a), D16) |
| **Seña: remonte sin cambio de total** (confirmar y volver con Esc / "Volver") | El paso se remonta con el mismo total; el hook adopta la seña y no escribe. Una fila editada no se adopta ni se toca | Hook (primera corrida) |
| **Seña: "Un solo método" o elegir método con varias filas en "Reservar"** | Queda una fila por el total completo (seña del 100 %, válida para el servidor); el hook **no** la re-propone. Al volver a "Pagar" queda como está (balanceada); al volver a "Reservar" se reemplaza por la seña | `payment-item.tsx` sin cambios; hook (4.4 (b)) |
| Seña sin conexión | Nada nuevo: es cálculo local; el servidor valida al sincronizar como hoy | — |
| `depositDefaultPercent` en 0, o seña < 0,01 | No se precarga; el cobro queda como hoy | 4.4 |
| Datos de tienda en caché del POS sin `depositDefaultPercent` | El campo ya está en el tipo y el servicio lo rellena con 30 (`get-user-pos-stores.service.ts:37-38`); si faltara, `undefined` → no se precarga | `calculate-deposit-prefill.ts` |
| Atajo `E` en Configuración | Va a Envíos y límites; en Productos y en Mi tienda sigue siendo vencimientos | `store-keyboard-shortcuts-provider.tsx` |
| Atajo `K` | Deja de existir | Proveedor y ayuda |
| Barra móvil | No muestra encabezados; la lista queda en el orden nuevo | `floating-nav-store.config.tsx` |

## 9. Tests

Unitarios con `bun run test`; de base con `*.dbtest.ts`. **No hace falta ningún `*.dbtest.ts`** en este trabajo, salvo si el implementador de la etapa 7 prefiere probar `update-store-basic-info.data.ts` contra la base (opcional: es una sola escritura). Nunca correr un `*.integration.test.ts`. Antes de usar un filtro, listar qué archivos agarra (regla del estándar).

| Etapa | Tests nuevos | Tests existentes que deben seguir pasando |
|---|---|---|
| 1 | Ninguno (se borra código sin usos). Verificar con `Grep` y `bunx tsc --noEmit` | Todos (ningún test importa los componentes borrados) |
| 2 | Componente `GeneralSettingsContent` (con `render-with-intl`, la acción mockeada): con `isEnabled: true` el interruptor "Pausar operaciones del equipo" se ve **apagado**; con `isEnabled: false`, **encendido**; al encenderlo llama a la acción con `isEnabled: false` y `storefrontEnabled` intacto; al apagarlo, con `isEnabled: true`; si la acción falla, vuelve al estado anterior y muestra `saveError`; el interruptor del storefront no cambia `isEnabled`. Textos: el label y la descripción salen de `messages` (es y en). Insignias: `StoreCard` muestra "Pausada" si `isEnabled: false` y no la muestra si es `true`; `StoreHeaderVisual` la muestra solo al dueño. Tests de claves: `store.header.pausedBadge|pausedTooltip`, `store.storeCard.pausedBadge|pausedTooltip` y `store.settings.general.pauseTeam.*` existen en `es.json` y `en.json` y **no** quedan las rutas viejas (`isEnabled`, `disabledBadge`, `disabledTooltip` de esos namespaces) | **Sin cambios y deben seguir pasando:** `__tests__/features/stores/check-store-access.test.ts` (incluido el caso `DISABLED`, `:109-112`), `activate-expiry-with-lots.action.test.ts`, `get-expiry-activation-preview.action.test.ts`, `__tests__/features/stores/components/store-card-hint.test.tsx` (arma una `Store` con `isEnabled: true`) |
| 3 | `calculate-deposit-prefill.test.ts` (puro): entra a RESERVED con una fila por el total; con recargo; con `%` 0; con varias filas; con la fila editada; sale de RESERVED y vuelve al total; el total cambia y se re-propone; primera corrida con modo RESERVED y la fila ya en la seña (solo adopta, no escribe). **Caso A:** `resyncOpeningPaymentRow` mueve la fila de seña del total viejo a la seña del total nuevo; no mueve una fila de seña que el cajero editó; con modo inicial `PAID` delega en `resyncSinglePaymentRow` (mismo resultado que hoy); con `%` 0 delega. **Caso B:** entrar a RESERVED con cero filas no escribe y marca `pendingEntry`; después llega una fila igual al total completo → se reemplaza por la seña y se apaga la marca; llega una fila con otro monto o dos filas → no se toca y se apaga la marca; salir de RESERVED apaga la marca. **Recargo (hallazgo 2):** primera corrida con la fila de apertura plana y un método con recargo → se adopta (tolerancia con y sin recargo); caso B con la fila automática que vale `total + recargo` → se reemplaza por la seña con recargo; salir de RESERVED con la fila de seña con recargo → vuelve al total con recargo; una fila a 0,004 de diferencia cuenta igual y a 0,006 no. **Remonte (hallazgo 1):** (i) un test del hook (con `renderHook`, estado del formulario en un componente de prueba) que lo desmonta y lo vuelve a montar en `RESERVED` con la fila en la seña: no escribe y adopta; (ii) después del remonte el total cambia (1000 → 1100): la fila pasa a 330; (iii) tras el remonte la fila editada (450) no se adopta y no se toca cuando cambia el total; (iv) **secuencia del rechazo:** remonte, total nuevo, y la continuación de `resyncSinglePaymentRow` aplicada a las filas vigentes (no a las capturadas) deja 330; con las capturadas dejaba 300 (el test documenta la diferencia). Para (iv), la lógica de la continuación se extrae a una función pura chica (`resyncRowsAfterRefresh(currentRows, oldTotalWithSurcharge, newTotal, surchargeOf)`, en `calculate-deposit-prefill.ts` o en `resolve-pos-order-error.ts` sin cambiar `resyncSinglePaymentRow`) para poder probarla sin montar el diálogo. **(b):** con una fila en el total completo en RESERVED (la dejó "Un solo método") el hook no escribe al re-renderizar; al volver a PAID no la toca; al volver a RESERVED la reemplaza por la seña. Un test de `useSurchargedPaymentRows` para `singlePaymentRow(key, base)` | `__tests__/features/sales/pos-screen-pricing.test.ts` (`resyncSinglePaymentRow`), los tests de checkout del POS que existan (`checkout-payment-step-pos-config.test.ts`, `payment-collection-card.test.ts` en `features/sales/__tests__`) |
| 4 | Ampliar `__tests__/features/global/components/section-page-frame-and-header.test.tsx` o uno nuevo para `SectionSideNav`: encabezado con texto en expandido; sin texto y con separador en riel; `group: ''` solo separador; sin `group` no dibuja nada; el primer grupo no tiene separador arriba. Usar `__tests__/helpers/render-with-intl.tsx` | `section-sidebar-collapse.test.tsx`, el test de `SectionSideNavRow` |
| 5 | Test de `mp-account/page`: sin la tarjeta de conexión; con aviso y enlace si no hay conexión; con saldo si hay. Test de `payments/page` (monta la tarjeta de MP y ya no monta envío/mínimos) | `__tests__/features/marketplace/components/mp-account-dashboard.test.tsx` |
| 6a | Páginas `settings/page` (redirige a `settings/general`) y `settings/shipping` (`StoreAccessDenied` sin permiso; con permiso monta las dos tarjetas dentro del proveedor con `initialSection="shipping"`). Proveedor: sin `initialSection` abre `"payment"` | `payments/page` sigue montando envío y mínimos (todavía no se cortan) |
| 6b | `store-settings-subnav.test.tsx` nuevo: orden y grupos de `getSubNavButtons(…, 'settings', …)`, atajos únicos, Cobros activo también en `mp-account`, no aparece `mpAccount`. **Test de coincidencia** contra una lista fija escrita en el test (`['G','V','L','C','E','O','Q','Z']`): los atajos de `getSubNavButtons`, los de `storeSettingsShortcuts` y los de la lista de ayuda con `conditionText: 'conditions.tabSettings'` son esos, en ese orden (en la lista de ayuda se comparan **solo las entradas de una letra**, `/^[A-Z]$/`: `Ctrl+S` y `settingsSave` comparten el `conditionText` y no entran). Barra móvil: orden nuevo, sin `danger` para un empleado, ignora `group`. `payments/page` ya no monta envío ni mínimos. Claves: no queda "Caja / POS" en `store.sidebar.pos`, `store.storePageHeader.settingsPos`, `store.settings.pos.title` ni `store.cashRegisters.list.mode.configuredIn` (es y en) | Actualizar `store-floating-nav-config.test.tsx` si el orden de entradas lo exige (los asserts de hoy usan `toContain('danger')`, que sigue valiendo), `resolve-shortcuts.test.ts` (usa el largo del grupo, no sus letras: debería seguir verde), `store-keyboard-shortcuts-ctrl-s.test.ts`, `sidebar-products-subnav.test.tsx`, `cash-registers-menu-visibility.test.tsx` y `cash-registers-screen.test.tsx` (el enlace a `settings/pos` no cambia) |
| 7 | Esquema Yup (recorte, límites, descripción vacía → `undefined`). Acción: sin permiso → `NO_PERMISSION`; empleado con `can_manage_store` → guarda; tienda cerrada → `CLOSED`; no escribe si no cambió nada; revalida las tres rutas; registra `STORE_UPDATED`. Formulario: botón solo con cambios, muestra errores, éxito y error | `legal-settings-page.test.tsx` (solo prueba el formulario de Legales) |
| 8 | Tarjeta de WhatsApp con `render-with-intl` (textos, plural, copiado); Apariencia sin literales (un test que renderiza la página con `render-with-intl` y busca las claves) | `whatsapp-connect-card-skeleton.test.tsx` |
| 9 | Ninguno | Suite completa (`bun run test` (ojo: sí puede tocar la base, ver "Pendiente anotado")) más `bunx tsc --noEmit` y `bun lint` |

Los requisitos nombraban cinco tests "que se rompen" (`resolve-shortcuts`, `store-floating-nav-config`, `store-keyboard-shortcuts-ctrl-s`, `legal-settings-page`, `cash-registers-screen`). Leídos uno por uno, **ninguno se rompe por el cambio de nombres o atajos** (usan proxies de etiquetas, largos de lista o rutas que no cambian). El plan los trata como "a verificar" y los actualiza solo si fallan.

## 10. Decisiones técnicas

- ✅ **D1. `Store.isEnabled` se conserva y se muestra como "Pausar operaciones del equipo", con el interruptor invertido en pantalla: encendido = en pausa.** Decisión del usuario sobre el concepto (2026-12-01); la polaridad la decide este plan. Razones: (1) el nombre es un verbo de acción, y un interruptor "Pausar" encendido que significa "operando" es contradictorio; (2) encendido = estado excepcional, que es lo que el dueño tiene que ver de un vistazo en una emergencia; (3) la inversión vive solo en el componente (`checked={!settings.isEnabled}`, guardar `isEnabled = !paused`) y no toca la columna, la acción ni los datos viejos (una tienda "habilitada" se ve con el interruptor apagado), así que no hay migración ni riesgo para los datos. Sin diálogo de confirmación: es un freno de emergencia y tiene que ser inmediato, y se revierte con un toque. El componente tiene test de la polaridad.
- ✅ **D2. Se conservan `STORE_ERROR_MESSAGES.DISABLED` y la clave `errors.store.disabled`; cambia solo el texto del mensaje.** Razón: el plan de carga rápida del POS y tres tests importan la constante, y la clave no se ve en pantalla. El nombre de la constante queda "desfasado" (se anota en "Pendiente": renombrar a `TEAM_PAUSED` cuando se quiera, con una pasada de `Grep` en todos los usos).
- ✅ **D3. `NavBtn.group` como cadena opcional con la regla "se dibuja cuando cambia"**, y `''` para el separador sin rótulo (Zona de peligro). Más robusto que marcar "primer ítem del grupo": sobrevive a que un filtro de permisos saque entradas.
- ✅ **D4. Seña: se precarga siempre al elegir "Reservar", con o sin "Pagar después"; con % = 0 no se precarga.** Razón en 4.4.
- ✅ **D5. La precarga vive en un efecto único (`useDepositPrefill`) dentro de `CheckoutSingleStep`**, no en cada cambio de modo, porque el modo se cambia desde cuatro lugares (menú, teclas `1/2/3` y el modo inicial). La lógica es una función pura; solo toca la fila cuando está en el valor que el propio efecto propuso (la editada a mano nunca se pisa).
- ✅ **D6. Plan B de la seña:** si al implementar hace falta tocar el servidor, el esquema o más de los archivos de la tabla de la etapa 3, se frena, se oculta el `NumberField` en `pos-checkout-card.tsx:104-121` (sin tocar la columna ni el dato) y se anota en "Pendiente".
- ✅ **D7. Los atajos NO tienen un objeto nuevo.** Se editan a mano las listas existentes (proveedor, barra de abajo, ayuda) y un test las compara contra una lista fija escrita en el test. Razón: el requisito 5 pide una sola fuente (`getSubNavButtons`), `features/global` no debe depender de `features/stores` y un objeto nuevo sería un agregado sin pedido. (Revisión 1, hallazgo 5.)
- ✅ **D8. `mp-account` se mantiene** (la enlazan la tarjeta, la home de operaciones y el aviso) pero sin la conexión. Es solo dueño, como hoy.
- ✅ **D9. Los namespaces de las tarjetas movidas no se mudan** (`store.settings.payments.globalSettings.*`): mover claves no aporta y multiplica el riesgo. La página nueva usa `store.settings.shipping.title|description`.
- ✅ **D10. `StoreAdminSidebar` (sin uso) no se borra**; solo se mantiene compilando.
- ✅ **D11. Legales no tiene textos a mano** (verificado): sale de la etapa de textos (decisión del usuario, 3) y sigue solo en el sidebar.
- ✅ **D12. Edición de nombre/descripción con `requireStoreAccessForAction(…, 'can_manage_store')`** (dueño y empleados con ese permiso). Decisión del usuario.
- ✅ **D13. Las otras 11 acciones de ajustes siguen solo-dueño.** Decisión del usuario. El desfasaje (la pantalla se muestra a empleados con `can_manage_store`, guardar falla) queda como **pendiente** (sección 12), a resolver con Arturo en otro trabajo.
- ✅ **D14. La seña corrige el pisado de `handleCheckout` en el origen** (`pos-page-content.tsx` arma la fila de apertura con la seña y usa `resyncOpeningPaymentRow`), y el hook espera cuando la lista está vacía (caso B). Razón en 4.4. Alternativa descartada: `setValues` funcional.
- ✅ **D15. Etapa 6 partida:** 6a (ruta `shipping`, redirección, proveedor; las tarjetas quedan también en Cobros) y 6b (menú, nombres, atajos, recorte de Cobros). Así la app anda al final de cada una y Envíos nunca queda sin menú.

- ✅ **D16. El resincronizado tras `PRICES_CHANGED`/`PROMO_ENDED` lee las filas vigentes (`paymentsRef`), y el hook no depende del orden de las escrituras.** Razón en 4.4 "Otros escritores" (a): la causa del pisado es una escritura con filas viejas capturadas en un `useCallback`, no una falta del hook; corregir la causa son tres líneas en `pos-checkout-form-content.tsx` y no cambia el comportamiento en `PAID`. Alternativa descartada: que el hook también re-proponga "cuando la fila es una seña vieja", porque no distingue esa fila de una editada por el cajero.
- ✅ **D17. Se mantienen la restauración al salir de "Reservar" y la re-propuesta si cambia el total** (decisión del usuario en la revisión 2, opción (a) de la pregunta 1). No se simplifica el diseño; la superficie extra (hook, `pendingEntry`, `resyncOpeningPaymentRow`, `pos-page-content.tsx`, y ahora `pos-checkout-form-content.tsx`) queda anotada en la sección 11 por ser zona de Horacio.

Sin preguntas ❓ abiertas para el usuario en este plan.

## 11. Coordinación con la hoja de ruta

Referencia: `agent-os/audits/launch-roadmap-2026-11.md`. Este trabajo **no figura** como ítem propio en la hoja de ruta.

**Ítems que toca o con los que se cruza**

| Ítem | Cómo se cruza |
|---|---|
| R-15 (link de pago de Mercado Pago; parte "ajustes" es de Arturo) | La tarjeta de conexión se muda a Cobros y `mp-account` queda solo con saldo. Si R-15 agrega ajustes de MP, tiene que irse a Cobros. Avisar antes de la etapa 5 |
| R-16 (cajas) | La pantalla `settings/pos` y `CASH_SETTINGS_ROUTE_PATTERN` (`cash-registers-routes.constants.ts:23`) **no cambian de URL**. Solo cambia el nombre en el menú |
| R-32 (atajos y hints) | La etapa 6b toca el sistema de atajos de Configuración. Si R-32 reordena atajos, los dos trabajos chocan en `store-keyboard-shortcuts-provider.tsx` y `keyboard-shortcuts.ts` |
| R-30 / R-31 (estilo industrial, padding) | La etapa 4 toca `SectionSideNav` (componente global) y la 7 agrega una tarjeta con estilo propio. Seguir las reglas del refactor (sin CSS propio) para no pelear con R-30 |
| R-33 (reportes de vencimiento en el sidebar) | Mismo archivo (`store-admin-sidebar.constants.tsx`), caso `products`. No se pisan si se coordina el orden de los merges |
| R-50 (Legales) | Cambia el nombre en el sidebar a "Legales" (ya se llama así) y se agrega la miga de pan. La pantalla no cambia |
| R-63 ("configuración por secciones") | Puede ser el mismo tema que esta obra; confirmar que no es otro pedido para evitar trabajo repetido |
| R-11 / R-12 | No se tocan |

**Archivos de zonas ajenas que se modifican.** Según la sección 2 de la hoja de ruta, todo lo que no es POS ni tienda pública es de Arturo o compartido. Lista completa por etapa (las carpetas agrupan). **Negrita = zona compartida (migraciones, permisos de empleados, `messages`)**; el resto es "administración de tienda" de Arturo.

| Etapa | Archivos | Aviso a Arturo |
|---|---|---|
| 1 | `features/stores/components/settings/payments/{tax-rate-card,limit-toggle-row,payments-branches-section}.tsx` (se borran), `features/stores/components/settings/alerts/alert-card.tsx` (se borra), `features/stores/types/components.ts`, `features/stores/services/create-store.service.ts` (comentario), `features/stores/types/create-store-form.types.ts` (comentario) | Aviso simple: es código muerto |
| 2 | `features/stores/components/settings/general/{general-settings-content,general-settings-skeleton}.tsx`, `features/stores/components/store-card.tsx`, `features/stores/components/store-header-visual.tsx`, **`messages/es.json`, `messages/en.json`** (incluye el texto de `errors.store.disabled`, que ven los empleados) | **Aviso previo**: cambia lo que ven sus empleados cuando la tienda está en pausa (solo texto). **No se toca** `require-store-access.service.ts` ni el cierre de tienda |
| 3 | (ninguno ajeno; es zona de Horacio, ver abajo) **`messages/*.json`** (un texto) | — |
| 4 | `features/global/components/section-side-nav/*` (componente nuevo y `section-side-nav.tsx`), `features/global/types/sidebar-nav.types.ts`, `features/global/types/section-side-nav.types.ts` | **Aviso previo**: componente global (R-30/R-31) |
| 5 | `app/[locale]/(private)/stores/[subdomain]/settings/payments/page.tsx`, `.../settings/payments/mp-account/page.tsx`, `features/stores/components/create-branch-form/payment-method-config-dialog.tsx`, **`messages/*.json`**; `features/marketplace/*` solo se **monta**, no se edita | **Aviso previo**: R-15 (Link de pago de MP) |
| 6a | `app/[locale]/(private)/stores/[subdomain]/settings/page.tsx` (nuevo), `.../settings/shipping/page.tsx` (nuevo), `features/stores/providers/payments-accordion-provider.tsx`, `features/stores/constants/routes.ts`, **`messages/*.json`** | Aviso simple |
| 6b | `app/.../settings/payments/page.tsx`, `features/stores/constants/{store-admin-sidebar.constants.tsx,store-page-header.constants.ts,floating-nav-store.config.tsx}`, `features/stores/components/{store-side-nav,store-floating-nav-registrar,store-admin-sidebar,store-keyboard-shortcuts-provider}.tsx`, `features/stores/types/sidebar.types.ts`, `features/stores/hooks/use-store-page-header-data.ts` (solo si hace falta para las migas de `shipping` y `legal`), `features/global/constants/keyboard-shortcuts.ts`, `features/guide/constants/guide-content.ts`, **`messages/*.json`** | **Aviso previo**: atajos (R-32) y menú. Coordinar con R-33 (mismo archivo del sidebar, caso `products`) |
| 7 | `features/stores/actions/update-store-basic-info.action.ts` (nuevo), `features/stores/data/update-store-basic-info.data.ts` (nuevo), `features/stores/schemas/update-store-basic-info.schema.ts` (nuevo), `features/stores/data/index.ts`, `features/stores/data/get-store-general-settings.data.ts`, `features/stores/types/general-settings.types.ts`, `features/stores/constants/messages.ts`, `features/stores/components/settings/general/{store-basic-info-card (nuevo),general-settings-fetcher,general-settings-skeleton}.tsx`, **`messages/*.json`**. Usa `requireStoreAccessForAction` sin modificarlo | **Aviso previo obligatorio: permisos de empleados (zona compartida).** Es la **primera** acción de ajustes de tienda que admite a un empleado con `can_manage_store`. Las otras 11 siguen solo-dueño: el desfasaje queda como pendiente para resolver con Arturo (D13) |
| 8 | `features/stores/components/settings/appearance/*`, `app/.../settings/appearance/page.tsx`, `features/whatsapp-bot/components/whatsapp-connect-card.tsx`, **`messages/*.json`** | Aviso: zona de Navi / WhatsApp (Arturo) |
| 9 | `agent-os/refactor-log.md`, `agent-os/audits/*` (solo si hace falta anotar) | — |
| todas | **`prisma/schema.prisma` y migraciones: no se tocan.** `messages/*.json` se toca en las etapas 2, 3, 5, 6a, 6b, 7 y 8: mergear etapa por etapa y el mismo día | — |

**Zona de Horacio (POS), etapa 3:** `features/sales/hooks/use-surcharged-payment-rows.ts`, `features/sales/components/checkout-form/steps/checkout-single-step.tsx`, **`features/sales/components/pos-page-content.tsx`** (`handleCheckout`, caso A), **`features/sales/components/checkout-form/pos-checkout-form-content.tsx`** (`paymentsRef` y la continuación del rechazo, 4.4 (a); tres líneas) y dos archivos nuevos en `features/sales/`. `payment-item.tsx` **no** se toca. El plan de carga rápida del POS (`agent-os/specs/2026-12-01-pos-new-sale-fast-load/`, rama actual) también toca `checkout-single-step.tsx` (etapas 3 y 8b) y `pos-page-content.tsx`; **también toca `pos-checkout-form-content.tsx`** (etapa 8b, tasks `:306` y `:347`: reescribe el efecto de recarga de métodos de `:146-189`; la etapa 3 de esta obra edita el `handleComplete` de `:405-419` y suma `paymentsRef`). **Orden de merge fijado: primero el plan de carga rápida del POS (rama actual); la etapa 3 de esta obra se rebasa sobre él** y, al rebasar, usa `paymentsRef` también en el efecto reescrito si hace falta (4.4 (c)). **Orden:** el bloqueo por "tienda deshabilitada" **no** cambia, así que los casos de ese plan no se rompen y **ya no hace falta** mergear en un orden especial por ese tema. Sí hace falta por los archivos compartidos: la etapa 3 de esta obra se rebasa sobre lo que ese plan haya mergeado en `checkout-single-step.tsx`, `pos-page-content.tsx` y `pos-checkout-form-content.tsx`. No se hacen en paralelo.

**Fechas.** El lanzamiento público es ~14 a 18 de diciembre (hoy: 1/12). Estimación total: unos 5,9 días de trabajo más revisiones (tasks.md), es decir 1,5 a 2 semanas al ritmo de 4 días productivos por semana. No entra todo antes del 14 si compite con cajas y Link de pago. Mínimo recomendado:

| Hito | Etapas mínimas | Motivo |
|---|---|---|
| Lanzamiento público (~14/12) | **3** (la seña ya configurada hoy no hace nada en el POS) y **2** (barata: 0,4 día; un interruptor cuyo nombre hoy confunde, "Tienda habilitada", pasa a decir lo que hace) | Lo único que un cliente nota como "no funciona" o "confunde" |
| Si hay una semana más | 4 + 5 + 6a + 6b (nuevo orden, MP en Cobros, Envíos) | Orden y claridad, no corrección. Las dos 6 van juntas para el menú; 6a sola ya deja Envíos accesible por URL |
| Después | 1, 7, 8, 9 | Limpieza, función nueva y textos |

## 12. Fuera de alcance

- Migraciones y borrado de la columna `store_checkout_settings.default_fulfillment_type` (hasta que exista R-02). `stores.is_enabled` **no** se borra: se conserva.
- Renombrar la constante `STORE_ERROR_MESSAGES.DISABLED`, la clave `errors.store.disabled` o el campo `Store.isEnabled`: solo cambian los textos visibles.
- Perfil → Configuración (`/profile/settings`).
- Interruptores 🚧 del POS (precio manual, productos personalizados, descuentos de cajero) y de Alertas (hasta que existan el envío de mails y los permisos de cajero). Alertas queda como "Próximamente".
- Cuenta corriente (`ACCOUNT_PAYMENT_AVAILABLE`).
- Mover la tarjeta de WhatsApp a una sección de Navi o Canales.
- Otros documentos legales (privacidad, devoluciones).
- Alinear las otras 11 acciones de ajustes con `can_manage_store` (D13; pendiente).
- Agregar Yup a `updateStoreGeneralSettingsAction`; sacar el `prisma` directo de `general-settings-fetcher.tsx`.
- Borrar `StoreAdminSidebar` y los textos de `messages` que sigan sin uso después de estas etapas (se revisan con `Grep` en la etapa 9, no se borran a ciegas).
- Cambiar rutas existentes: ninguna URL de Configuración cambia (solo se suma `shipping`).
- Cambiar la versión de Prisma o correr comandos de Prisma que escriban.

### Pendiente anotado

- Borrar `store_checkout_settings.default_fulfillment_type` con una migración cuando exista R-02. Verificado el 2026-12-01: ningún `.ts` la lee.
- Nombres de código desfasados con la interfaz: `Store.isEnabled`, `STORE_ERROR_MESSAGES.DISABLED` y `errors.store.disabled` hoy significan "equipo en pausa". Renombrar (a, por ejemplo, `TEAM_PAUSED`) en un trabajo aparte, con `Grep` de todos los usos y coordinando con el plan de carga rápida del POS y los tests que usan la constante.
- Desfasaje de permisos de ajustes (D13): las pantallas de Configuración se muestran a empleados con `can_manage_store`, pero 11 acciones de guardado son solo-dueño (la nueva de nombre y descripción es la excepción). Resolver con Arturo: o se pasan a `can_manage_store` o se oculta el formulario a no dueños.
- Si la seña se oculta (D6): rehacer la conexión cuando haya tiempo.
- **Pausa soltada desde una pestaña vieja:** `updateStoreGeneralSettingsAction` recibe los dos valores en cada cambio, así que una pestaña abierta antes puede reactivar al equipo sin avisar al cambiar "Storefront habilitado" (4.2). En una pasada futura, que la acción reciba solo el campo que cambió. No se toca en este trabajo.
- **Código y texto muertos con el nombre viejo:** `store.disabledScreen` (`es.json:1759-1763`, "Esta tienda está deshabilitada") y `features/stores/components/store-disabled-screen.tsx` no tienen ningún importador (verificado con `Grep`); el texto no se ve. No se tocan en este trabajo; borrarlos junto con `StoreAdminSidebar` en otra pasada. Reverificado el 2026-12-03 (etapa 9): siguen sin importadores.
- **Nombre de tema duplicado sin localizar:** `${theme.name} (copia)` (`store-themes-manager.tsx:85`) se guarda en español sea cual sea el idioma; localizarlo cambiaría lo que se escribe en la base. Decidir con producto. Además, `store-themes-manager.tsx:21` importa `StoreThemesManagerHandle` y no lo usa (import sin uso, de antes de esta obra).
- **`bun run test` sí toca la base (afirmación falsa del plan):** `scripts/run-unit-tests.ts` usa el glob `**/*.test.{ts,tsx}`, que incluye los `*.integration.test.ts` y `*.pos-integration.test.ts`, y esos escriben en la base real (la de producción). La frase "`bun run test` no toca la base" (tasks.md 9.5, `AGENTS.md`) es falsa mientras esos archivos existan. Correr la suite completa solo con ese glob acotado, o archivo por archivo con `bun test <archivo>`. Arreglar el script o mudar esos tests a `*.dbtest.ts` es un trabajo aparte.
- **Dos tests de `branch-payment-methods` fallan** por falta de un mock de `is-store-branch.data` (informado por el coordinador al cerrar la etapa 9; no investigado acá). No se arregla en esta obra.
- **`section-page-frame-and-header.test.tsx` espera `pb-20`** y falla (informado por el coordinador; no investigado acá). Revisar si el desfasado es el test o el marco; no se toca acá.
- **Aviso previo a Arturo pendiente** (zonas compartidas, sección 11) en las etapas 2, 4, 5, 6b, 7 y 8, junto con el desfasaje de permisos de ajustes (D13): todavía no se le avisó de ninguna.
- Etapa 9: claves de `messages` borradas por no tener usos: `store.settings.payments.taxRate.{title,description,save,saveError,saveSuccess,invalidValue}` (es y en). Se conservan `taxRate.field.*` y `branchMethods.title` (los usan `minimums-taxes-card.tsx` y `payment-settings-card.tsx`; la etapa 1 había anotado `branchMethods.title` como huérfana por error). `mpAccount`: no existe esa clave. `store.disabledScreen` se conserva (solo se anota).

## Cambios por revisión 1

Una línea por hallazgo de `reviews/plan-review-1.md`:

1. **Hallazgo 1 (D1 sobre premisa falsa):** resuelto por decisión del usuario: `isEnabled` se conserva y se renombra "Pausar operaciones del equipo". Se quitó la etapa de borrado, la consulta previa a producción (tarea 2.0) y la pregunta P1. Secciones 1, 2.2, 3, 4.1, 4.2, 5, 6.2, 8 y 10 (D1, D2) reescritas; polaridad decidida en D1.
2. **Hallazgo 2 (seña vs `handleCheckout` y lista vacía):** 4.4 define el caso A (se corrige en `pos-page-content.tsx` con `resyncOpeningPaymentRow`; el hook adopta la fila en su primera corrida) y el caso B (`pendingEntry`); `pos-page-content.tsx` entra en la tabla de la sección 5, en la zona de Horacio y en la etapa 3; tests (sección 9) y paso manual 9 de la etapa 3; D14.
3. **Hallazgo 3 (zonas ajenas incompletas):** la tabla de la sección 11 se reescribió por etapa con todos los archivos, lo compartido en negrita y el aviso previo a Arturo por etapa; D12 y D13 (acción nueva de permisos de empleados) con su aviso.
4. **Hallazgo 4 (choque con el POS):** ya no hay choque por "tienda deshabilitada" (el bloqueo se conserva). Queda el orden por los archivos compartidos (`checkout-single-step.tsx`, `pos-page-content.tsx`), escrito en la sección 11 y en el encabezado de `tasks.md`.
5. **Hallazgo 5 (atajos):** D7 reescrita: no se crea `STORE_SETTINGS_SHORTCUTS`; listas a mano y test contra una lista fija. Sección 6.1, etapa 6b.
6. **Hallazgo 6 (etapa 6 ancha):** partida en 6a y 6b (D15); las tarjetas de envío quedan duplicadas entre 6a y 6b para que Envíos nunca quede sin menú.
7. **Hallazgo 7 (nombres viejos):** tabla de "Caja / POS" en 6.2 (`store.settings.pos.title`, `configuredIn`, `sidebar.pos`, `settingsPos`); `store.analytics.channels.POS` queda (es un canal). Los docs de `isEnabled` ya no se tocan (se conserva).
8. **Hallazgo 8 (claves duplicadas):** 2.2 lista las rutas completas de las claves y las que no se tocan (`storefront.checkout.branch.disabledTooltip`).
9. **Hallazgo 9 (bloque comentado de `store-card.tsx`):** 2.2 y tarea 2.3: solo se editan `:195` y `:287`; el bloque `:205-234` no se toca.

## Cambios por revisión 2

Una línea por hallazgo de `reviews/plan-review-2.md` (y la decisión del usuario sobre su pregunta 1: se mantiene el diseño actual, D17):

1. **Hallazgo 1 (importante, otros escritores de las filas de pago):** 4.4 suma "Otros escritores" con (a) el resincronizado tras `PRICES_CHANGED`/`PROMO_ENDED` y el remonte del paso (corregido leyendo las filas vigentes con `paymentsRef`, D16, con la alternativa descartada) y (b) "Un solo método" / elegir método con varias filas (documentado: el hook no re-propone; qué pasa al volver a Pagar o Reservar). 2.4 (dos filas nuevas), sección 5 (`pos-checkout-form-content.tsx` y `payment-item.tsx` sin cambios), sección 8 (tres casos), sección 9 (tests de remonte en RESERVED, total que cambia tras el remonte, secuencia del rechazo y (b)), sección 11 (`pos-checkout-form-content.tsx` en la zona de Horacio) y tareas 3.4c y 3.x en `tasks.md`.
2. **Hallazgo 2 (recargo):** 4.4 "Regla de comparación de montos": tolerancia 0,005 contra el monto con y sin el recargo del método de la fila; tests con recargo en la primera corrida, el caso B y la salida de RESERVED; sección 8.
3. **Hallazgo 3 (lista de ayuda de atajos):** N9 y N10 de 2.1 y tarea 6b.6: las dos listas se reordenan a `G, V, L, C, E, O, Q, Z`; sale `shortcuts.store.settingsMpAccount`.
4. **Hallazgo 4 (tipo del `data` de la etapa 7):** 4.3 "Lectura para la pantalla" y tarea 7.5: tipo nuevo `StoreGeneralSettingsData`; el fetcher pasa a cada componente solo lo suyo.
5. **Hallazgo 5 (encabezado de `tasks.md`):** la etapa 7 sale de la lista de independientes (depende de la 2).
6. **Hallazgo 6 (pausa soltada desde una pestaña vieja):** anotado en 4.2 y en "Pendiente anotado"; la acción no se toca.
7. **Hallazgo 7 (textos y simplicidad):** `store.disabledScreen` y `store-disabled-screen.tsx` anotados como muertos (sección 5 etapa 9, "Pendiente anotado", tareas 9.2 y 9.3), sin tocarlos. Simplicidad: el usuario decidió mantener el diseño (D17); no se simplifica.

## Cambios por revisión 3

Una línea por hallazgo de `reviews/plan-review-3.md`:

1. **Hallazgo 1 (`paymentsRef` en el render):** 4.4 (a), sección 5 y tarea 3.4c: la ref se actualiza en un `useEffect`/`useLayoutEffect`, no en el render; sin `eslint-disable`.
2. **Hallazgo 2 (caso A, seña ya adoptable):** 4.4 caso A y tarea 3.1: en corridas que no son la primera, si la fila ya es igual a la seña del total vigente el hook la adopta como última propuesta y no escribe (con test); corregida la frase "el `.then` escribe el mismo monto".
3. **Hallazgo 3 (6b.7 pegada a 6b.6):** `tasks.md`: separadas en dos líneas.
4. **Hallazgo 4 (efecto de recarga de métodos):** 4.4 (c) y tarea 3.4c; sección 11 fija el orden de merge: primero el plan de carga rápida del POS, la etapa 3 se rebasa sobre él.
5. **Hallazgo 5 (test de atajos y `Ctrl+S`):** sección 9 (6b) y tarea de test de 6b: se comparan solo las entradas de una letra.

## Lo que cambió al implementar

Etapa 3 (revisión de código 1, 2026-12-03):

- `calculateDepositPrefill` recibe además `previousTotal` (el total de la corrida anterior, `null` en la primera); es lo que le permite saber que "el total cambió" sin mirar el estado del formulario.
- `lastProposal` guarda la **base sin recargo** de la última seña propuesta o adoptada; se compara contra la fila con y sin recargo (`isRowAt`), así que no hace falta guardar el monto con recargo.
- Reglas extra, no escritas en el plan pero coherentes con el caso A: al entrar a "Reservar" (y con `pendingEntry`), si la fila única ya vale la seña, se adopta sin escribir; si el total cambia y la fila ya no es la última propuesta (editada o varias filas), el hook deja de proponer (`lastProposal` pasa a `null`).
- `resyncRowsAfterRefresh(currentRows, previousTotalWithSurcharge, newTotal, surchargeOf)` recibe el total nuevo **sin** recargo y una función `surchargeOf(row, base)`; calcula el recargo adentro. El resultado es el mismo que el de las tres líneas originales de `pos-checkout-form-content.tsx`.
- `depositAmount` redondea con `Math.round(total * %) / 100` (un solo redondeo, sin pasar por `total * % / 100`).

Etapa 5 (revisión de código 1, 2026-12-03):

- Sin diferencias con el plan. Detalle: `mp-account` muestra el aviso "no conectado" para cualquier estado distinto de `CONNECTED` (también `NEEDS_REAUTH`), y el enlace lleva a Cobros, donde está la tarjeta que permite reconectar.

Etapa 6b (revisión de código 1, 2026-12-03):

- `store.settings.payments.description` se reescribió ("Conectá Mercado Pago y configurá los medios de pago y los plazos de reserva de tu tienda" / en equivalente): el texto viejo prometía "checkout" y la pantalla ya no trae envío ni mínimos.
- `store.storePageHeader.settingsGeneral` ("Configuración general") no se tocó: el menú dice "General" y la miga de pan "Configuración general". Se deja así (el plan no pedía cambiarlo); es la única sección cuya miga no repite el texto del menú.

Etapa 7 (revisión de código 1, 2026-12-03):

- Sin diferencias con el plan. Detalle: la guardia devuelve la tienda leída en la misma petición (`cache()` de React vive solo dentro de una petición, así que en la acción es un dato fresco); el "sin cambios" compara contra eso. Los placeholders de la tarjeta reusan los de `store.create.form` ("Mi Tienda Increible", "Describe tu tienda..."): están sin tilde y en tuteo, anotado como observación menor.

Etapa 8 (revisión de código 1, 2026-12-03):

- Sin diferencias con el plan. Detalle: el texto en español es idéntico al de antes (los 14 literales de Apariencia y los 8 de la tarjeta de WhatsApp). El plural ICU es `one`/`other` en los dos idiomas, que es lo que usa `Intl.PluralRules` para es y en: el 0 da `other`, igual que antes. Una excepción de forma: en es, desde 1.000.000 (múltiplos) ICU usa la categoría `many` y, al no estar declarada, cae a `other`, igual que antes.
- El nombre que se guarda al duplicar un tema (`${theme.name} (copia)`, `store-themes-manager.tsx:85`) **queda a mano y fuera de esta etapa**: es un dato que se escribe en la base, no un texto de pantalla; localizarlo cambiaría lo que se guarda según el idioma de quien duplica. Pendiente a decidir con producto.
