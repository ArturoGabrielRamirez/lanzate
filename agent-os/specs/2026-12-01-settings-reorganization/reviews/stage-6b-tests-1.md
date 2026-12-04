# Etapa 6b: informe de tests, vuelta 1

## Tests escritos / actualizados

Nuevos (en `__tests__/features/stores/`):

- `store-settings-subnav.test.tsx` (31 casos):
  - `getSubNavButtons(..., 'settings', ...)`: ocho entradas en el orden G V L C E O Q Z; grupos `groupStore` x3, `groupSales` x3, `groupNotices`, `''` para peligro (y ninguno `undefined`); hrefs; atajos de una letra y únicos; sin entrada `mpAccount`, sin `mp-account` y sin `K`; íconos; una sola activa en cada una de las ocho rutas; Cobros activa en `payments/mp-account`; ninguna activa en una ruta desconocida.
  - `getStoreSectionNavItems` (filtro de store-section-nav): el dueño ve las ocho; un empleado con `can_manage_store` ve siete (sin Zona de peligro, sin separador huérfano al final); sin contexto de acceso ve todo; Cobros sigue activa en `mp-account` tras el filtro; el grupo `groupSales` empieza en Cobros.
  - Coincidencia contra la lista fija escrita en el test `['G','V','L','C','E','O','Q','Z']`: `getSubNavButtons`, `storeSettingsShortcuts` (entrada `statusBar.section`) y `KEYBOARD_SHORTCUTS` con `conditionText: 'conditions.tabSettings'` filtrando `/^[A-Z]$/` (Ctrl+S queda afuera), en ese orden; las tres coinciden entre sí; sin `K` ni `settingsMpAccount` en la ayuda; cada letra describe su sección con texto en es y en; Ctrl+S sigue en la ayuda.
  - Barra móvil (`buildStoreFloatingNavConfig`): panel `history` + el orden nuevo; ninguna entrada trae `group`; empleado con solo `can_manage_store`: el mismo orden sin `danger` (y sin `history`, que pide otro permiso).
- `store-keyboard-shortcuts-settings-e.test.tsx` (16 casos): con el proveedor real, `react-hotkeys-hook` reemplazado por un registro y el router de bprogress por un espía (sin mockear `next-intl`, `nuqs` ni `@/i18n/navigation`; el pathname llega por `render-with-intl`): E en Configuración va a `settings/shipping`; G V L C O Q Z van a su sección; K no hace nada; ninguna letra va a `mp-account`; E en Productos, en el contexto de operaciones y en la raíz de la tienda sigue yendo a `products/expiry`; E, C y O en Pedidos no van a ningún lado.
- `store-settings-labels-messages.test.ts` (66 casos): `SubNavLabels` (leída de la interfaz) con `shipping`, `groupStore`, `groupSales`, `groupNotices` y sin `mpAccount`; los tres objetos de etiquetas (StoreSideNav, registrador de la barra móvil, StoreAdminSidebar sin uso, leídos del texto fuente) cubren todas las claves obligatorias, no sobran claves, cada `key: t("key")` coincide y existe en `store.sidebar` (es y en); los dos que se usan cubren también las opcionales; paridad es/en de `store.sidebar.*`, `store.storePageHeader.*` y `shortcuts.store.*`; claves nuevas presentes y no vacías; `mpAccount`, `settingsMpAccount` (header) y `shortcuts.store.settingsMpAccount` ya no existen (es y en) ni se nombran en las fuentes del menú; título de la miga = nombre del menú (siete secciones, es y en) y la ayuda de atajos dice lo mismo ignorando mayúsculas; `shipping` y `legal` existen en el encabezado; títulos de pantalla de Envíos y Cobros; sin "Caja / POS" ni "POS / Register" en `store.sidebar.pos`, `store.storePageHeader.settingsPos`, `store.settings.pos.title` y `store.cashRegisters.list.mode.configuredIn` (todos dicen "Punto de venta" / "Point of sale"); `store.analytics.channels.POS` sigue "Caja / POS".

Actualizados / ampliados:

- `payments-page.test.tsx` (10 casos, antes 7): se reemplazó el caso desactualizado ("el resto de las secciones siguen en la página (envío y mínimos salen en la etapa 6b)") por: quedan MP, medios de pago y plazos, en ese orden; no se monta envío ni mínimos ni sus esqueletos (dueño y empleado con permiso); y el archivo de la página ya no nombra shipping ni minimums.
- `store-floating-nav-config.test.tsx` (+2): el panel de Configuración sigue el orden nuevo sin `group`; empleado con `can_manage_store` sin `danger`.
- `resolve-shortcuts.test.ts` (+3): la barra de abajo en tres páginas de Configuración (incluida `mp-account`) lista `G V L C E O Q Z`, con E y sin K.
- `cash-registers-screen.test.tsx` (+2 aserciones en un caso): el aviso del modo de cajas dice "Configuración › Punto de venta" y no "Caja / POS".
- Revisados sin cambios (pasan, no hacía falta ampliar): `store-keyboard-shortcuts-ctrl-s.test.ts` (la nueva cobertura de E/K está en archivo propio, porque ese test mockea `@/i18n/navigation`), `legal-settings-page.test.tsx` (solo prueba el formulario de Legales), `sidebar-products-subnav.test.tsx`, `keyboard-shortcuts-registry.test.ts`, `cash-registers-menu-visibility.test.tsx`.

## Corridas

Cada archivo en su propio proceso (`bun test <archivo>`), sin filtros por carpeta, sin `*.integration.*` ni `*.pos-integration.*` y sin tocar la base:

| Archivo | Resultado |
|---|---|
| `store-settings-subnav.test.tsx` | 31 pass |
| `store-keyboard-shortcuts-settings-e.test.tsx` | 16 pass |
| `store-settings-labels-messages.test.ts` | 66 pass |
| `payments-page.test.tsx` | 10 pass |
| `store-floating-nav-config.test.tsx` | 14 pass |
| `resolve-shortcuts.test.ts` | 28 pass |
| `cash-registers-screen.test.tsx` | 22 pass |
| `store-keyboard-shortcuts-ctrl-s.test.ts` | 3 pass |
| `legal-settings-page.test.tsx` | 2 pass |
| `sidebar-products-subnav.test.tsx` | 4 pass |
| `keyboard-shortcuts-registry.test.ts` | 4 pass |
| `cash-registers-menu-visibility.test.tsx` | 7 pass |
| `settings-shipping-constants-messages.test.ts`, `shipping-page.test.tsx` (6a, regresión) | 10 + 9 pass |

- Dos fallas durante la escritura, ambas del test (no del código): un caso esperaba `history` en el panel móvil de un empleado con solo `can_manage_store` (esa entrada pide otro permiso), y otro esperaba que no hubiera ningún handler de `k` (queda el de Perfil, protegido con `isInProfile`, que no hace nada dentro de una tienda). Corregidos.
- `bunx tsc --noEmit`: sin errores.
- `bunx eslint` sobre los siete archivos de test tocados o creados: sin avisos.
- dbtests: no corresponden a esta etapa (no se escribieron ni corrieron).

## Hallazgos

Ninguno bloqueante. No se tocó código de la app.

- Observación menor (ya conocida de la revisión de código): `store.storePageHeader.settingsGeneral` sigue en "Configuración general" / "General settings" mientras el menú dice "General". Los tests de nombres cubren las otras siete secciones y dejan `general` afuera a propósito.
- Observación: el test de las etiquetas lee los objetos desde el texto fuente de los componentes (están inline en componentes de cliente). Si alguien los extrae a una constante, el test avisa con "marker not found" y hay que apuntarlo al nuevo lugar.

## Pasos de prueba manual

Preparación: servidor ya levantado; una tienda con Mercado Pago conectado y otra sin conectar si se puede; dos usuarios: el dueño y un empleado con solo el permiso de configuración (`can_manage_store`). Ruta base: `/es/stores/<tienda>/settings/general`.

Cosas que los tests no cubren: lo visual, el riel colapsado, el tooltip, el móvil, el inglés, la navegación real y la ayuda en pantalla.

1. Dueño, entradas a Configuración. Desde la barra superior, desde la lista "Tus tiendas" y desde el ícono de ajustes del encabezado: en los tres cae en General.
2. Dueño, sidebar expandido en Configuración. Ver: encabezado "Tienda" (General, Apariencia, Legales); "Ventas" (Cobros, Envíos y límites, Punto de venta); "Avisos" (Alertas); y Zona de peligro separada por una línea y sin rótulo. El primer grupo no lleva línea arriba. Cada entrada con su ícono; la actual resaltada. No hay "Cuenta MP".
3. Dueño, sidebar colapsado (botón de contraer o Ctrl+B). Ver: solo íconos, con una línea fina entre grupos y antes de Zona de peligro, sin texto de encabezados. Pasar el cursor sobre un ícono: sale el nombre ("Cobros", "Envíos y límites", "Punto de venta"...). Expandir y colapsar varias veces: sin saltos raros.
4. Dueño, atajos dentro de Configuración (cursor fuera de cualquier campo de texto): G, V, L, C, E, O, Q, Z llevan a General, Apariencia, Legales, Cobros, Envíos y límites, Punto de venta, Alertas y Zona de peligro. `K` no hace nada (ni navegación ni mensaje). Con el cursor dentro de un campo de texto, las letras no navegan.
5. Dueño, `E` fuera de Configuración. En Productos: va a Lotes (vencimientos), como antes. En "Mi tienda" (Operaciones): también va a Lotes. En Órdenes: no hace nada. Las letras C y O fuera de Configuración no abren Cobros ni Punto de venta.
6. Dueño, ayuda de atajos (tecla `H` o el botón de la barra de abajo). Estando en Configuración: la lista de Configuración muestra G, V, L, C, E, O, Q, Z en ese orden con "Envíos y límites" en la E, sin K, y `Ctrl+S`. La barra de abajo muestra `G/V/L/C/E/O/Q/Z`.
7. Dueño, Cobros (`.../settings/payments`). Ver: tarjeta de Mercado Pago arriba, medios de pago y plazos de reserva. **No** hay envío fijo, envío gratis, mínimo, máximo ni impuesto. Título de pestaña y miga: "Cobros".
8. Dueño, Envíos y límites (`.../settings/shipping`, o la tecla E). Ver envío fijo, envío gratis, mínimo, máximo e impuesto. Cambiar el envío y guardar; recargar y comprobar que persiste. Igual con el mínimo o el impuesto. Miga y título: "Envíos y límites".
9. Dueño, `.../settings/payments/mp-account` (entrando por "Ver cuenta" de la tarjeta de Cobros). Abre con saldo y pagos recientes, y el menú marca "Cobros" (no hay entrada propia). "Volver a Cobros" regresa.
10. Dueño, resto de pantallas: Punto de venta (título "Punto de venta", no "Caja / POS"), Legales, Apariencia, Alertas, Zona de peligro. Comprobar el título de la pestaña y la miga de pan de cada una con el nombre nuevo. Ir a Operaciones, Cajas: el aviso del modo de cajas dice "Se cambia en Configuración › Punto de venta…" y su enlace va a esa pantalla. En Analíticas, el canal de venta sigue llamándose "Caja / POS" (es esperado).
11. Empleado con solo `can_manage_store`. Entrar a Configuración: el sidebar muestra siete entradas, Tienda / Ventas / Avisos, **sin** Zona de peligro y sin línea ni espacio vacío al final. La tecla `Z` lleva a la ruta de peligro (el atajo existe), pero la página la rechaza: confirmar que no muestra nada de borrado de tienda. En Cobros ve el aviso "solo dueño" en lugar de la conexión con Mercado Pago. En Envíos y límites puede entrar.
12. Pantalla angosta (móvil o ventana estrecha), dueño. Abrir el menú flotante de Configuración: lista Historial, General, Apariencia, Legales, Cobros, Envíos y límites, Punto de venta, Alertas, Zona de peligro, en ese orden, **sin** encabezados de grupo. Tocar cada una navega bien y marca la actual. Repetir con el empleado: sin Zona de peligro.
13. Inglés (cambiar el idioma en Perfil) y repetir 2, 3, 6, 7, 8 y 12. Esperado: encabezados "Store", "Sales", "Notices"; "Payments", "Shipping and limits", "Point of sale", "Legal", "Danger zone"; la ayuda de atajos con "Shipping and limits" en la E; el aviso de cajas "Change it in Settings › Point of sale…". Sin textos en español mezclados.
14. Guía. Abrir la Guía de la tienda, el paso de Mercado Pago: dice "Andá a Configuración → Cobros → MercadoPago…" y el enlace dice "Ir a Cobros" y lleva a Cobros.
15. Sin conexión (modo avión del navegador). Estando en Configuración, activar modo avión y cambiar de sección con el menú y con los atajos: la navegación puede fallar o quedarse cargando como cualquier pantalla del servidor (esto no cambió); comprobar que no aparece ningún texto roto ni claves de traducción a la vista (por ejemplo `store.sidebar.shipping`).
16. No aplican a esta etapa: impresión de ticket, mails y varios dispositivos.
