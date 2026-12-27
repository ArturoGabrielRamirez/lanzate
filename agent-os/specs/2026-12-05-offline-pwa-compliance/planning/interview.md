# Entrevista: Offline y PWA

## Lo que ya existe en el código
- **PWA: casi nada.** No hay `manifest`, ni service worker, ni `public/sw.js`, ni ícono 192/512 (solo `app/icon.png` 256x256 y `app/apple-icon.png` 180x180; logos en `public/brand/`). `app/layout.tsx:14-18` define solo `viewport` (sin `themeColor`). `next.config.ts` no tiene ninguna opción de offline. No hay `app/manifest.ts`.
- **Ventas del POS sin conexión: ya hecho** (`agent-os/audits/pos-point-8-offline-sales.md`, implementado 2026-10-26): cola en IndexedDB (`features/sales/data/pending-orders-queue.data.ts`), sincronización con el POS abierto (`features/sales/hooks/use-offline-order-sync.ts`), barra de pendientes (`features/sales/components/pos-offline-queue-banner.tsx`), panel (`pos-offline-queue-drawer.tsx`), tipos en `features/sales/types/offline-queue.types.ts`. Se encola si `navigator.onLine === false` (`pos-checkout-form-content.tsx`).
- **Turnos de caja sin conexión: ya hecho** (cajas etapa 19): abrir, cerrar y movimientos van a la misma cola (`features/cash-registers/utils/queue-offline-cash-shift-operation.ts`, `features/sales/data/pending-cash-shift-operations.data.ts`, `pos-offline-cash-shift-operations.tsx`). Guarda el dispositivo del turno en `features/cash-registers/utils/pos-cash-shift-device-storage.ts`.
- **Lo que falta para que eso sirva de verdad:** sin service worker, el navegador no puede **cargar** la página sin red. La cola solo funciona si el POS ya estaba abierto cuando se cortó internet; recargar o abrir el POS desde cero sin conexión falla.
- El spec viejo del POS móvil (`agent-os/specs/2026-03-27-mobile-pos-order-creation/planning/requirements.md:9,136-149`) pedía `public/sw.js` y "POS works offline"; el service worker nunca se hizo. `mission.md:59,78` y `roadmap.md:21` prometen "Offline-Capable POS".
- **Next.js de esta versión** (`node_modules/next/dist/docs/01-app/02-guides/offline-support.md`, `progressive-web-apps.md`, `03-api-reference/05-config/01-next-config-js/useOffline.md`): hay una opción **experimental** `experimental.useOffline` + hook `useOffline` (`next/offline`) que reintenta navegaciones y Server Actions cuando vuelve la red y avisa del estado; **no** cubre recargar la página sin red (eso exige service worker). `app/manifest.ts` es la forma oficial del manifest. La skill `pwa-expert` suma patrones de cache, instalación, sync y actualización.

## Ronda 1
**Preguntas hechas:**
1. Cómo partir el trabajo y qué va primero (opciones: A PWA instalable + abrir el POS sin conexión / B solo instalable / C todo junto; recomendada: A)
2. Qué parte de la app debe abrir sin conexión (opciones: POS y cajas / POS + pedidos y productos en solo lectura / toda la administración; recomendada: POS y cajas)
3. Qué escrituras sin conexión más allá de ventas y turnos, que ya existen (opciones: ninguna / pedidos y movimientos de stock / crear y editar productos; recomendada: ninguna)
4. Qué entra en "instalable" (multi: ícono y nombre, botón de instalar, pantalla "sin conexión", aviso de nueva versión; recomendadas: todas menos aviso opcional)

**Respuestas del usuario:**
1. "Primero": eligió "Instalable + POS en frío (Recomendada)".
2. "Alcance": "Idealmente toda la app me gustaria que pudiera trabajar offline pero con prioridad en el dashboard y la POS+cajas"
3. "Escrituras": "Como te dije anteriormente, la idea es poder ir cubriendo absolutamente todo lo que se pueda, todas las acciones deberian poder tener su contraparte offline y si no se pudiera que haya un aviso o bloqueo de boton, lo que sea. Pero quiero que todas las acciones se puedan hacer sin internet"
4. "Instalación" (varias): "me gustan todas las opciones. Quizas podriamos hacer lo minimo para comenzar pero dejar las otras anotadas para cuando termine la feature"

**Lo que queda abierto:** mínimo exacto de este trabajo y hoja de ruta de fases; política de conflictos, antigüedad de datos, cierre de sesión con aparato compartido, cómo se muestra el estado.

## Ronda 2
**Preguntas hechas:**
1. Qué entra en este primer trabajo (opciones: A manifest + íconos + service worker que abre POS y cajas en frío + pantalla sin conexión + botón instalar / B A más dashboard en solo lectura / C solo instalable; recomendada: A)
2. Conflictos al sincronizar una venta hecha sin conexión (opciones: A aceptar siempre y marcar para revisión / B rechazar si no se puede cumplir / C aceptar ventas, rechazar el resto; recomendada: A)
3. Antigüedad aceptada de datos guardados (opciones: A sin límite, siempre con "actualizado hace X" / B límite de 7 días / C límite de 24 horas; recomendada: A)
4. Cierre de sesión en el aparato (opciones: A con pendientes avisar y no borrar la cola, sin pendientes borrar todo / B nunca borrar / C bloquear el cierre con pendientes; recomendada: A)

**Respuestas del usuario:**
1. "Mínimo": "Lo anterior + dashboard" (instalable + POS y cajas en frío + dashboard en solo lectura con los últimos datos guardados). No eligió la recomendada.
2. "Conflictos": "Aceptar y marcar (Recomendada)"
3. "Antigüedad": "Sin límite + fecha (Recomendada)"
4. "Sesión": "Avisar si hay pendientes (Recomendada)"

**Lo que queda abierto:** (ver ronda 3). Sugerencia mía (sin preguntar, el usuario no la objetó): el estado pendiente / sincronizado / rechazado reutiliza la barra y el panel que ya existen en el POS, y se amplía a un indicador global. Sugerencia mía (sin preguntar): el estado pendiente / sincronizado / rechazado reutiliza la barra y el panel que ya existen en el POS, y se amplía a un indicador global.

## Hallazgos ronda 3 (dashboard)
- Hay **dos** pantallas de inicio para el dueño: `/dashboard` (`app/[locale]/(private)/dashboard/page.tsx`: saludo, tarjetas de sus tiendas vía `getDashboardDataAction` y `getUserStoresAction`, alerta de Mercado Pago, modo vender/comprar) y el inicio de cada tienda `/stores/[subdomain]/operations` (`operations/(home)/page.tsx`: estadísticas de la tienda vía `getStoreDetailAction`, checklist de sucursales, turnos viejos, estado de MP). `/stores/[subdomain]` redirige al dueño a `operations`, y al empleado le muestra `EmployeeStoreHome`.
- Todo se arma en el servidor (Server Components + Server Actions con Prisma); no hay lectura de esos datos desde el navegador. El POS vive en `/new-sale` (`app/[locale]/(private)/new-sale/page.tsx`, `PosPage` cliente).

## Ronda 3
**Preguntas hechas:**
1. Qué es "dashboard" (opciones: A las dos pantallas de inicio / B solo /dashboard / C solo inicio de tienda; recomendada: A)
2. Primera vez sin datos guardados (opciones: A precargar tras iniciar sesión y, si no hay, mensaje claro / B solo guardar lo que se visitó / C precarga manual; recomendada: A)
3. Dispositivos objetivo (opciones: A celular y escritorio, Chrome/Edge/Safari / B solo Android y escritorio Chromium / C solo celular; recomendada: A)
4. Qué de instalación entra ahora (opciones: A ícono y nombre + pantalla sin conexión + botón instalar, aviso de versión nueva después / B también aviso de versión / C solo ícono y nombre; recomendada: A)

**Respuestas del usuario:**
1. "Dashboard": "Las dos (Recomendada)" — /dashboard y el inicio de cada tienda (operations) tienen que verse sin conexión.
2. "Primera vez": "Precarga tras login (Recomendada)" — al entrar con internet se guarda lo necesario para POS, cajas e inicios; si algo falta, se muestra "todavía no hay datos guardados, conectate una vez".
3. "Dispositivos": "Celular y escritorio, todos (Recomendada)" — incluye Safari/iPhone.
4. "Instalación": "vayamos con la 1 pero anota lo de la version asi lo hacemos mas adelante" — opción 1: ícono y nombre + pantalla "sin conexión" + botón de instalar (con instrucciones para iPhone). El aviso de "hay una versión nueva" queda anotado para después.

**Lo que queda abierto:** nada. Se cierra con requirements.md.
