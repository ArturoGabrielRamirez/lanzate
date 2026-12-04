# Reorganizar la configuración de la tienda (`/stores/[subdomain]/settings`): requisitos

Pedido de Horacio, 2026-12-01. Decisiones de Horacio (✅). Leyenda: ✅ decidido, 💡 nota o sugerencia, ❓ abierto.

## 1. Qué hay hoy (verificado leyendo el código y buscando quién consume cada valor)

Sidebar de Configuración (`getSubNavButtons`, caso `settings`, en `features/stores/constants/store-admin-sidebar.constants.tsx`): General, Pagos, Cuenta MP, Caja / POS, Alertas, Apariencia, Legales, Peligro. Lista plana, sin agrupar. Las mismas entradas se arman para escritorio (`store-side-nav.tsx`), para la barra móvil (`getStoreSectionNavItems` en `features/stores/utils/store-section-nav.ts`, compartida) y para los atajos (`store-keyboard-shortcuts-provider.tsx`).

| Pantalla | Opción | Estado |
|---|---|---|
| General | Tienda habilitada (`Store.isEnabled`) | ✅ funciona como freno de emergencia del equipo: si está apagada, `assertActionAccess` (`require-store-access.service.ts`) rechaza todas las acciones de los empleados (no del dueño) con `STORE_ERROR_MESSAGES.DISABLED`; hay insignia «Deshabilitada» en `store-card.tsx` y `store-header-visual.tsx`. No afecta la tienda pública (eso es `storefrontEnabled`). |
| General | Tienda online habilitada (`storefrontEnabled`) | ✅ bloquea pedidos online |
| General | Tarjeta «Navi en WhatsApp» (QR) | ⚠️ no es configuración; textos escritos a mano |
| Pagos | Pagos múltiples, pagar después, reservas, compra sin cuenta, métodos por sucursal | ✅ |
| Pagos | Cuenta corriente (fiado) | 🚧 oculta por `ACCOUNT_PAYMENT_AVAILABLE` |
| Pagos | Envío fijo, envío gratis desde | ✅ |
| Pagos | Mínimo y máximo de pedido, impuesto | ✅ (el impuesto vive dentro de «Límites de pedido») |
| Pagos | Plazos de reserva | ✅ |
| Cuenta MP | Conexión con Mercado Pago | ✅ solo dueño |
| Cuenta MP | Saldo y pagos recientes | ⚠️ son reportes |
| Caja / POS | Modo de cobro y entrega por defecto, cliente, notas, costo | ✅ |
| Caja / POS | % de seña por defecto (`depositDefaultPercent`) | ❌ llega al cliente del POS (`PosStore.depositDefaultPercent`, `features/sales/types/pos.types.ts:34`) pero nada lo usa; la seña se tipea a mano |
| Caja / POS | Precio manual, productos personalizados, descuentos de cajero | 🚧 tres interruptores apagados |
| Caja / POS | Configuración de cajas | ✅ detrás de la bandera de cajas |
| Alertas | Días de aviso de vencimiento | ✅ |
| Alertas | Interruptor general, nueva orden, cancelada, stock bajo, resumen diario y semanal | 🚧 deshabilitados; nadie envía esos mails |
| Apariencia | Temas | ✅ (textos escritos a mano: «Nuevo tema», «Escritorio», «Móvil», y el `metadata`) |
| Legales | Términos de venta | ✅ (el enum solo tiene `SALES_TERMS`) |
| Peligro | Cerrar tienda | ✅ solo dueño |

Código muerto (sin usos fuera de su propio archivo y de tipos): `TaxRateCard` (duplicado de `MinimumsTaxesCard`), `LimitToggleRow`, `PaymentsBranchesSection` (duplica la lista dentro de `PaymentSettingsCard`), `AlertCard`. Columna sin lector: `StoreCheckoutSettings.defaultFulfillmentType` (el POS usa el de `StorePosSettings`).

Faltantes: después de crear la tienda no hay dónde editar nombre ni descripción (solo logo y banner, desde el header). No hay `settings/page.tsx`: `/settings` a secas no resuelve.

Perfil → Configuración (`/profile/settings`): «Próximamente», con los 5 ítems del sidebar deshabilitados. **Fuera de alcance** (ver sección 4).

## 2. Problema

La configuración creció por capas: opciones que no hacen nada, tarjetas duplicadas, pantallas que mezclan temas (el impuesto en «Límites», los reportes de MP en «Configuración») y un sidebar plano sin orden lógico. Hay que dejar solo lo que funciona, ordenarlo y que el sidebar lo refleje.

## 3. Decisiones

- ✅ **Sidebar plano con encabezados de grupo, sin árboles.** `SectionSideNav` hoy solo sabe de filas planas. No se le agrega desplegable (haría falta estado de apertura, qué pasa en el riel colapsado, estado activo y menú móvil, para 8 entradas). Se agrega un **encabezado de grupo no interactivo** opcional en la fila (`NavBtn.group`): en el sidebar expandido es un rótulo chico; en el riel colapsado es un separador fino; la barra móvil lo ignora.
- ✅ **«Tienda habilitada» (`isEnabled`) SE CONSERVA y se renombra** (decisión de Horacio, 2026-12-01, tras ver que es un freno de emergencia: pausa todas las operaciones de los empleados, el dueño sigue operando). Nuevo nombre: **«Pausar operaciones del equipo»**, con descripción que aclare que no afecta la tienda online ni al dueño. ⚠️ Cuidado con la semántica: hoy el interruptor es «habilitada» (encendido = normal); el plan debe decidir si se mantiene la polaridad (encendido = operando) o se invierte la UI sin tocar la columna, y dejarlo claro en textos. No se borra el interruptor, la acción, los tipos, el layout ni la escritura del cierre de tienda. Sin migraciones.
- ✅ **Columna sin uso:** solo `store_checkout_settings.default_fulfillment_type` queda sin lector; no se borra (el estándar exige migraciones aditivas y la base de desarrollo es la de producción). Anotada en «Pendiente» hasta que exista R-02.
- ✅ **Seña por defecto:** si ya hay cableado, se conecta. El % ya llega al POS; falta usarlo: al elegir «Reservado» en el cobro del POS, el monto de la seña se precarga con `total × % / 100`, editable. Si en el plan resulta que hay que construir mucho más que eso, se **oculta el campo**, se anota en «Pendiente» y se hace en otro momento.
- ✅ **Alertas se deja como «Próximamente»** (sin cambios en la pantalla; solo cambia su lugar en el sidebar).
- 💡 **Supuesto (a confirmar):** los tres interruptores 🚧 del POS (precio manual, productos personalizados, descuentos de cajero) también se dejan como están, por coherencia con Alertas.
- ✅ **Mapa nuevo del sidebar** (grupos y atajos de letra, que solo valen dentro de Configuración):

  | Grupo | Entrada | Ruta | Atajo |
  |---|---|---|---|
  | Tienda | General | `settings/general` | G |
  | Tienda | Apariencia | `settings/appearance` | V |
  | Tienda | Legales | `settings/legal` | L |
  | Ventas | Cobros | `settings/payments` | C |
  | Ventas | Envíos y límites | `settings/shipping` (nueva) | E |
  | Ventas | Punto de venta | `settings/pos` | O |
  | Avisos | Alertas | `settings/alerts` | Q |
  | (al final, separada) | Zona de peligro | `settings/danger` | Z |

  Las rutas existentes **no cambian de URL** (no hay redirecciones que mantener, salvo la ruta nueva). Cambian los **nombres**: «Pagos» → «Cobros», «Caja / POS» → «Punto de venta», «Legales» (queda), «Peligro» → «Zona de peligro» (igual que en el perfil).
- ✅ **Cuenta MP sale del sidebar.** Su conexión pasa a ser una tarjeta en «Cobros» (arriba). La ruta `settings/payments/mp-account` **se mantiene** solo para saldo y pagos recientes (ya la enlaza `mercadopago-connect-card.tsx`, el aviso de reautenticación y la home de operaciones); deja de repetir la tarjeta de conexión.
- ✅ **Se parte «Pagos»:** «Cobros» queda con métodos y reglas de pago (`PaymentSettingsCard`) y plazos de reserva; «Envíos y límites» recibe `ShippingSettingsCard` y `MinimumsTaxesCard` (envío, mínimo, máximo, impuesto).
- ✅ **`/settings` redirige a `/settings/general`.**
- ✅ **Edición de nombre y descripción de la tienda** en «General» (hoy no existe). El subdominio no se edita. La acción nueva admite al dueño y a empleados con `can_manage_store`. Las otras 11 acciones de ajustes siguen solo-dueño; ese desfasaje (la pantalla se muestra a empleados con `can_manage_store` pero guardar falla) se anota en «Pendiente», no se toca acá. Es zona compartida con Arturo (permisos de empleados): avisarle.
- ✅ **Textos a mano pasan a `messages`** en Apariencia y la tarjeta de WhatsApp (es y en). Legales ya usa `messages`: queda fuera de esta etapa (sigue en el sidebar).
- ✅ **Sin migraciones y sin cambios de versión de Prisma.**
- ✅ **Pipeline.** Se hace con el flujo `feature-pipeline` (plan → revisión → etapas con revisión de código y tests).

## 4. Fuera de alcance / pendiente anotado

- Perfil → Configuración (apariencia, tema, zona horaria, idioma, notificaciones): los ítems deshabilitados siguen. 💡 Queda para otro momento decidir si se sacan o si se llevan ahí el idioma y el tema que ya existen en otros lugares.
- Interruptores 🚧 del POS y de Alertas: se hacen cuando exista la funcionalidad (envío de mails, permisos de cajero).
- Cuenta corriente (fiado): sigue oculta por `ACCOUNT_PAYMENT_AVAILABLE`.
- La tarjeta de WhatsApp queda en «General» (no hay hoy una sección de Navi o Canales donde moverla). 💡 Cuando exista esa sección, se muda.
- Otros tipos de documento legal (privacidad, devoluciones): el enum solo tiene `SALES_TERMS`.
- Si el % de seña no se pudiera conectar con poco trabajo: se oculta y queda anotado acá.
- Columna sin uso que queda en la base: `store_checkout_settings.default_fulfillment_type`; se borra con una migración cuando exista R-02.
- Desfasaje de permisos: las 11 acciones de ajustes existentes son solo-dueño, pero las pantallas se muestran a empleados con `can_manage_store` (ven el formulario y falla al guardar). Para otro momento, con Arturo.

## 5. Requisitos

1. Borrar el código muerto de la sección 1 y sus tipos, sin tocar lo que sí se usa.
2. Conservar `Store.isEnabled` y renombrarlo en la interfaz como «Pausar operaciones del equipo» (es y en, con descripción clara; revisar insignias «Deshabilitada» y el mensaje `STORE_ERROR_MESSAGES.DISABLED` por coherencia de nombre). **Sin migraciones ni cambios en `prisma/schema.prisma`.** Desaparece la etapa de borrado.
3. Conectar el % de seña al POS (o ocultar el campo si no entra).
4. `NavBtn.group` opcional, encabezado en `SectionSideNavRow`/`SectionSideNav`, separador en el riel colapsado, ignorado por la barra móvil.
5. Nuevo orden, nombres y atajos de la sección 3 en las **tres** copias de la lista (sidebar de escritorio, barra móvil, atajos), con una sola fuente (`getSubNavButtons`) y `STORE_SETTINGS_SECTIONS` con la clave nueva `SHIPPING`.
6. Página nueva `settings/shipping`, con permisos y `StoreAccessDenied` como las demás; las tarjetas movidas conservan su comportamiento.
7. Tarjeta de Mercado Pago en «Cobros»; `mp-account` solo con saldo y pagos recientes (y un acceso para volver a Cobros).
8. `settings/page.tsx` con redirección.
9. Formulario de nombre y descripción en «General», con acción de servidor `actionWrapper` + Yup, revalidación del header y de la tienda pública.
10. Textos a mano de Apariencia y de la tarjeta de WhatsApp a `messages/es.json` y `messages/en.json` (Legales ya está en `messages`).
11. Enlaces que apuntan a pantallas movidas siguen funcionando (guía, aviso de MP, home de operaciones, diálogo de métodos de pago, `store-card`, `store-header-toolbar`, `employee-store-home`).
12. Tests: los que se rompen por el cambio de nombres/atajos se actualizan (`resolve-shortcuts`, `store-floating-nav-config`, `store-keyboard-shortcuts-ctrl-s`, `legal-settings-page`, `cash-registers-screen`); se agregan los de la lista de la etapa.
13. Documentación: fila en `agent-os/refactor-log.md` y actualizar el catálogo si cambia algún componente global.
