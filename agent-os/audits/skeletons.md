# Auditoría de skeletons

> **Estado: terminado** (revisado el 2026-11-25). Las ramas planificadas están hechas: `skeletons-lists` (v0.105.27), `skeletons-cards-and-details` (v0.105.28) y `skeletons-details` (v0.105.29). El pendiente de "Navi en WhatsApp" (§10) ya tiene su skeleton.

Informe del 2026-10-30, sobre `dev` v0.105.26. Nació de que el skeleton de la búsqueda del POS no se parece a lo que carga después y de la sospecha de que la mayoría ya no cubre bien su pantalla.

**Cómo se hizo.** Se listaron los archivos de skeleton, se buscó dónde se usa cada uno (sin contar barriles ni tests), se identificó qué componente real reemplaza cada uno (el que va en el `Suspense`) y se comparó la estructura. No hay forma de capturar las pantallas desde acá, así que lo marcado "verificar" necesita mirarse con la red lenta (ver sección 5). Los conteos son aproximados.

## 1. Inventario

| Dato | Cantidad |
|---|---|
| Archivos de skeleton propios | 35 |
| Sin ningún uso (no los importa nadie, ni barriles ni tests) | 5 |
| Fallbacks de `Suspense` armados en el lugar (`<Skeleton className="h-56 …" />`) | 12, más 3 de `mx-3 mb-3 h-10` |
| Fallbacks `null` (no se ve nada mientras carga) | 18 |
| `loading.tsx` genérico (rutas privadas y de tienda) | 2, desde v0.105.22 |

## 2. Hallazgos

### A. Archivos sin uso: borrar
`ProductAdminSectionsSkeleton`, `InventoryListSkeleton`, `MinimumOrderSkeleton`, `PaymentsBranchesSkeleton` y `TaxRateSkeleton`. Ninguno se importa desde ninguna parte.

Aparte: `InventoryListSkeleton` pertenece a una pantalla de inventario que ya no existe como ruta (no hay `products/inventory` en `app/`). `InventoryListFetcher` y `InventoryListContainer` tampoco los usa ninguna página; solo aparecen en tipos. Son código muerto de la misma familia y conviene revisarlos para borrar (fuera del alcance de esta auditoría).

### B. Listas: cinco skeletons casi iguales y con el estilo viejo
`ActivityLogSkeleton`, `ProductListSkeleton`, `OrderListSkeleton`, `BranchListSkeleton` (y `SaleEventListSkeleton` con otra variante) arman la misma cosa: encabezado de columnas, una pila de `Skeleton h-16 rounded-xl` separados por `gap-2` y el paginador. Las listas reales ya usan una **tabla industrial** (`IndustrialTableShell`: un solo marco con filas divididas por líneas). El skeleton muestra tarjetas sueltas redondeadas y la lista real, una tabla; al terminar de cargar, el diseño "salta".
- Solo `NotificationsPageSkeleton` ya está dentro del `IndustrialTableShell`.
- Los cinco repiten la misma estructura: lo lógico es un `ListSkeleton` global con el encabezado como parámetro.

### C. Tablas con `DataTable`
`BatchListSkeleton` y `SaleEventListSkeleton` dibujan filas como tarjetas con borde (`rounded-lg border bg-card`) con anchos fijos (`w-[160px]`, `w-[100px]`…); las pantallas reales usan `DataTable` con sus propias columnas. Ya no coinciden en columnas ni en anchos. A verificar.

### D. Tarjetas del panel y de la lista de tiendas
`StoreStatsSkeleton` y `StoresListSkeleton` usan el `Card` de shadcn con 3 columnas. Las pantallas reales usan `IndustrialCard` (con la cabecera "TIENDA — 01", el logo, los íconos), la tarjeta de Navi, la de "Nueva tienda" y, en el panel, el bloque inferior de tres avisos. Hoy el skeleton no se parece a ninguno.

### E. Pantallas de detalle (producto, variante, orden, sucursal)
- Las de producto y variante usan skeletons de cuando tenían otro formato (marzo): una imagen cuadrada, líneas de texto, tres filas.
- La orden usa `OrderDetailCardSkeleton`, que es un rectángulo único (`h-72` por defecto) para tarjetas muy distintas, y los detalles de la sucursal usan rectángulos sueltos `h-40`, `h-56`, `h-72` y `h-96` escritos en la propia pantalla. No se parecen a las tarjetas reales.

### F. Encabezados
`StoreHeaderSkeleton` y `ProfileHeaderSkeleton` usan un `container` con degradado y avatar redondo. El encabezado real (`EntityBanner`) es otro: el logo cuadrado, el rótulo, las pestañas y los botones. Falta verificar medidas, pero el desajuste es seguro.

### G. Búsqueda del POS
`PosSearchResultSkeleton` dibuja filas horizontales (imagen, dos líneas de texto y un botón) en una grilla de 1 o 2 columnas. Los resultados reales son una grilla de **tarjetas** de 1, 2, 3 o 4 columnas. Es el caso que viste.
Nota: en el mismo archivo (`pos-search-results.tsx`), los dos avisos de "sin resultados" siguen armados a mano con `opacity-50`; quedaron fuera de la adopción de `EmptyState`.

### H. Lugares que no muestran nada al cargar (`fallback={null}`)
Análisis de la tienda (4 secciones), facturación del perfil (3), el panel (1) y dos tarjetas del detalle de orden. Durante la carga hay un hueco, y el contenido "aparece" de golpe.

### I. Lo que parece estar bien
- **Ajustes de la tienda** (alertas, general, pagos, POS): se hicieron junto con sus secciones (abril y octubre) y coinciden en fecha con ellas. Verificar visualmente, pero no se esperan cambios.
- **MercadoPago** (saldo, cobros, conexión): de octubre, hechos con `BaseCard`, como las pantallas reales.
- **Notificaciones**: ya usa el `IndustrialTableShell`.
- **Avatar** (`UserAvatarSkeleton`): sirve.

## 3. Propuesta

Dos ramas, con la limpieza primero:

| Rama | Contenido | Tamaño |
|---|---|---|
| `refactor/skeletons-lists` | Borrar los 5 archivos sin uso. Crear `ListSkeleton` global (encabezado como parámetro, filas dentro del `IndustrialTableShell`, paginador) y usarlo en actividad, productos, órdenes, sucursales y notificaciones. Skeletons de `DataTable` (lotes, campañas). Skeleton de la búsqueda del POS como grilla de tarjetas | M |
| `refactor/skeletons-cards-and-details` | `IndustrialCard` en `StoresListSkeleton` y `StoreStatsSkeleton`; encabezados (tienda y perfil); detalle de producto, variante, orden y sucursal con la forma de sus tarjetas reales; skeletons donde hoy el fallback es `null` (análisis, facturación, panel) | M |

El `InventoryList*` muerto se borra en la primera rama solo si se confirma que no se usa.

## 4. Cómo evitar que se vuelvan a desfasar
- Que cada skeleton **viva al lado** de su componente y se arme con las mismas piezas (mismas constantes de columnas y de alturas de fila), no con medidas escritas a mano.
- Agregar al catálogo "si necesitás X, usá Y" de `refactor-log.md`: "si cambiás una lista o una tarjeta, cambiá su skeleton".
- Más adelante, en `feature/eslint-conventions`: avisar si un archivo de skeleton no se importa desde ninguna parte.

## 5. Cómo verificar (necesito tu ayuda)
Para lo marcado "verificar": en DevTools, pestaña Network, elegí **Slow 4G**, y navegá entre las pantallas; con eso el skeleton se ve el tiempo suficiente para compararlo con el contenido final. Las que más conviene mirar: encabezado de la tienda, detalle de producto y detalle de una orden.

## 6. Decisiones
1. ¿Borramos los 5 archivos sin uso y revisamos después el código muerto del inventario? (recomendado)
2. ¿Un `ListSkeleton` global para las cinco listas? (recomendado)
3. ¿Dos ramas, como se propone, o una sola?

## 7. Lo que se vio probando la rama 1 (2026-10-30)
- **Listas:** el skeleton de productos y la lista cargada coinciden en columnas y filas.
- **`loading.tsx` genérico (v0.105.22):** aparecía antes de cada tabla (órdenes, historial, productos) y antes de "Mi tienda", con una forma que no es la de ninguna de esas pantallas. Se quitó junto con `PageLoading`. Para la rama 2: un `loading.tsx` por ruta, armado con las mismas piezas de la página (filtros + `ListSkeleton`; en "Mi tienda", los accesos rápidos y los avisos).
- **"Mi tienda" (`/stores/<tienda>/operations`) se desfasa según la resolución** (capturas del 2026-10-30):
  - ancho (≥ 1600 px): bien;
  - ~1500 px: el texto de los accesos rápidos se corta ("Abrí la caja y cargá…");
  - ~1200 px: los accesos rápidos quedan en una sola columna con los títulos cortados ("Nueva V…", "Mercado…") y los avisos solo con "No mostrar más / Expandir";
  - ~940 px: los accesos rápidos pasan a mosaicos de solo ícono y los avisos a botones de solo ícono; aparece el menú inferior;
  - ~860 px: encabezado con el rótulo debajo del nombre y mosaicos de solo ícono.
  Va a una rama aparte (`refactor/store-home-responsive`): definir cómo debe verse en cada ancho y arreglar los cortes.
  Causa y arreglo (rama `refactor/store-home-responsive`): el grupo de avisos fijo en ~520 px dejaba a los accesos rápidos solo lo que sobraba (172 px a 1200, 452 a 1500 de ancho CSS). Ahora el layout sigue el ancho del contenedor y no el de la pantalla.

## 8. Nota del 2026-10-30: las tarjetas de tiendas
Los skeletons de la sección de tarjetas del panel y de `/stores` (`StoresListSkeleton` y `StoreStatsSkeleton`) tienen el **estilo viejo**: tarjetas `Card` de shadcn, redondeadas, con avatar circular. La sección real ya es industrial y no solo trae las tarjetas de tienda (`IndustrialCard` con la cabecera "TIENDA — 01", el logo cuadrado, el banner y los íconos de acción): también la tarjeta de **Navi**, la de **"Nueva tienda"** (con su botón "Crear tienda") y, en el panel, los tres avisos de abajo. Los tres tipos de tarjeta necesitan su skeleton, con esquinas rectas, la cabecera con el rótulo en monoespaciada y las marcas de las esquinas. Va en `refactor/skeletons-cards-and-details`.

## 9. Detalles (2026-10-30, `refactor/skeletons-details`)
- Medidas tomadas en la app real (CSS px, 2133 de ancho): producto, tarjeta de detalle 833 de alto, imágenes 350, resumen 328; variante 732 / 438 / 233; orden 750 / 265 / 149 / 139 / 125. La sucursal quedó con alturas estimadas (656 / 224 / 224 / 160), sin medir.
- Los `loading.tsx` de órdenes, productos y sucursales tapaban también las rutas hijas (el detalle de una orden mostraba el skeleton de la lista). Se resolvió con grupos de rutas `(list)` y un `loading.tsx` propio por detalle.
- Los `fallback={null}` de análisis (4) y facturación (3) no cubrían nada: la página espera los datos antes de renderizar, y en facturación el `Suspense` solo envuelve al banner de pago (condicional). Se resolvió con un `loading.tsx` en cada ruta (`AnalyticsSkeleton`, `BillingHistorySkeleton`; facturación en un grupo `(history)` para no tapar `my-plan`).
- Siguen sin skeleton a propósito: los avisos condicionales del detalle de orden, el banner de pago y el banner de MercadoPago del panel (reservar lugar dejaría un hueco cuando no aparecen).

## 10. Pendiente anotado el 2026-10-30: "Navi en WhatsApp" sin skeleton
`/stores/<tienda>/settings/general` (`app/[locale]/(private)/stores/[subdomain]/settings/general/page.tsx`): el `Suspense` usa `GeneralSettingsSkeleton`, que dibuja solo la tarjeta "Store Access" (los dos interruptores). Pero `GeneralSettingsFetcher` renderiza, debajo de esa tarjeta, la tarjeta **"Navi en WhatsApp"** (`WhatsappConnectCard`: QR, link directo, botón copiar y el contador de mensajes restantes), y esa llega recién cuando terminan la consulta de la tienda y la de cuota. Mientras carga, la página muestra una sola tarjeta y después aparece la segunda de golpe (~380 px de alto: encabezado, QR de 160 px, campo del link, botón y franja de cuota). Hace falta sumar esa tarjeta al skeleton, con las mismas medidas, usando `BaseSurface` como el componente real. Ojo: `WhatsappConnectCard` devuelve `null` si no está `NEXT_PUBLIC_WHATSAPP_PHONE_NUMBER`, así que el skeleton tiene que respetar la misma condición para no reservar un hueco que después no se usa. Va en una rama de skeletons (`refactor/skeletons-settings` o junto con los lugares que faltan).

