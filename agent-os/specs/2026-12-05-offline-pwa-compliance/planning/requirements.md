# Requisitos: Offline y PWA (primer trabajo)

Pedido de Horacio, 2026-12-05. Decisiones del usuario (✅). Leyenda: ✅ decidido, 💡 nota o sugerencia, ❓ abierto.

## Qué hay hoy (verificado leyendo el código)

| Tema | Estado | Dónde |
|---|---|---|
| Manifest, service worker, íconos 192/512 | No existen. Solo `app/icon.png` (256) y `app/apple-icon.png` (180); logos en `public/brand/` | `app/layout.tsx:14-18` (solo `viewport`, sin `themeColor`); `next.config.ts` sin opciones de offline |
| Ventas del POS sin conexión | Hecho (cola en el dispositivo, se sincroniza con el POS abierto) | `features/sales/data/pending-orders-queue.data.ts`, `features/sales/hooks/use-offline-order-sync.ts`, `features/sales/components/pos-offline-queue-banner.tsx`, `pos-offline-queue-drawer.tsx`, `features/sales/types/offline-queue.types.ts`; auditoría `agent-os/audits/pos-point-8-offline-sales.md` |
| Turnos de caja sin conexión (abrir, cerrar, movimientos) | Hecho, misma cola | `features/cash-registers/utils/queue-offline-cash-shift-operation.ts`, `features/sales/data/pending-cash-shift-operations.data.ts`, `pos-offline-cash-shift-operations.tsx`, `pos-cash-shift-device-storage.ts` |
| Cargar una página sin red | No se puede: la cola solo sirve si el POS ya estaba abierto al cortarse internet | falta service worker |
| Inicio del dueño | Dos pantallas armadas 100% en el servidor: `/dashboard` y `/stores/[subdomain]/operations` | `app/[locale]/(private)/dashboard/page.tsx`; `operations/(home)/page.tsx`; el empleado ve `EmployeeStoreHome` |
| POS | `/new-sale`, `PosPage` cliente | `app/[locale]/(private)/new-sale/page.tsx` |
| Promesa de producto | "Offline-Capable POS" | `agent-os/product/mission.md:59,78`, `roadmap.md:21`; spec viejo `2026-03-27-mobile-pos-order-creation` pedía `public/sw.js` y nunca se hizo |
| Next.js de esta versión | `app/manifest.ts` es la forma oficial; `experimental.useOffline` reintenta navegaciones y acciones al volver la red pero no cubre recargar sin red | `node_modules/next/dist/docs/01-app/02-guides/offline-support.md`, `progressive-web-apps.md` |

## Problema

Se prometió un POS que funciona sin internet, pero sin service worker el navegador no puede abrir la app sin red: la cola de ventas y turnos solo sirve si el POS ya estaba abierto. Además la app no se puede instalar como aplicación. El dueño y su equipo no pueden confiar en vender, abrir caja ni mirar el estado de su negocio cuando se corta internet.

## Decisiones

### Visión global
- ✅ A largo plazo, **toda la app** debe poder trabajar sin conexión: todas las acciones con su contraparte offline y, donde no se pueda, un aviso o un botón bloqueado. ("quiero que todas las acciones se puedan hacer sin internet").
- ✅ Se hace por fases. Este trabajo es solo la primera (ver "Fuera de alcance / pendiente anotado").

### Alcance de este trabajo
- ✅ Que la app sea **instalable** (PWA).
- ✅ **POS y cajas abren en frío** (recargar o abrir desde cero sin conexión) y siguen usando la cola existente.
- ✅ **Dashboard en solo lectura** con los últimos datos guardados, en las **dos** pantallas de inicio: `/dashboard` y el inicio de cada tienda (`operations`).
- ✅ Instalación mínima: ícono y nombre, pantalla "sin conexión" y botón de instalar (con instrucciones para iPhone, donde no hay botón nativo).
- ✅ Dispositivos: celular y escritorio, todos los navegadores principales, **incluye Safari/iPhone**.
- ✅ Primera vez: **precarga tras iniciar sesión** (con internet se guarda lo necesario para POS, cajas e inicios). Si algo falta, se muestra "todavía no hay datos guardados, conectate una vez".

### Reglas de datos
- ✅ Conflictos al sincronizar una venta hecha sin conexión: **aceptar siempre y marcar para revisión**.
- ✅ Antigüedad de datos guardados: **sin límite**, siempre mostrando "actualizado hace X".
- ✅ Cierre de sesión en el aparato: si hay pendientes, **avisar y conservar solo la cola**; sin pendientes, **borrar todo** lo guardado.

### Sugerencias mías (el usuario no las objetó)
- 💡 Estado de cada operación pendiente / sincronizado / rechazado: reutilizar la barra y el panel que ya existen en el POS y ampliarlos a un **indicador global** visible en toda la app.
- 💡 Sesión y permisos en frío (cómo se sabe quién es el usuario sin red, qué puede ver un empleado): lo resuelve el plan. Los permisos se **revalidan al volver la red**.

## Fuera de alcance / pendiente anotado

Hoja de ruta de fases (el usuario pidió dejarlo anotado):
1. **Esta fase:** instalable + POS y cajas en frío + dashboard solo lectura (dos inicios) + precarga + instalación mínima.
2. Pendiente: aviso de **"hay una versión nueva"** (decisión explícita del usuario: "anota lo de la version asi lo hacemos mas adelante").
3. Pendiente: lectura sin conexión del resto de la administración (pedidos, productos, clientes, stock, etc.).
4. Pendiente: escrituras sin conexión del resto de las acciones (pedidos, movimientos de stock, crear y editar productos, etc.), cada una con su contraparte offline o con aviso/botón bloqueado.
5. Pendiente: cobertura de la tienda pública y de empleados con permisos, según se defina en fases posteriores.

Fuera de esta fase, sin nada decidido: notificaciones push, sincronización en segundo plano con la app cerrada, escrituras offline fuera de ventas y turnos de caja.

Zonas compartidas con Arturo a cuidar (💡, avisar antes de tocar): permisos de empleados (se revalidan al volver la red), migraciones si el plan necesitara alguna, stock (las ventas offline descuentan al sincronizar), variables de entorno y configuración (`next.config.ts`, cabeceras) si el service worker lo exige.

Posible choque con la hoja de ruta: `roadmap.md:21` ya lista "Offline-Capable POS" y `agent-os/audits/launch-roadmap-2026-11.md` ordena prioridades de lanzamiento; este trabajo cumple esa promesa pero amplía el alcance a dashboard e instalación, así que conviene confirmarlo en el punto de control del plan. Tampoco debe pisarse con el refactor de UI en curso (`agent-os/refactor-log.md`): los componentes nuevos usan los globales.

## Requisitos

1. La app tiene manifest con nombre, íconos (incluidos los tamaños que piden los navegadores y el de iPhone) y color de tema, y se puede instalar en celular y escritorio. (Alcance, dispositivos)
2. Hay un botón de instalar donde el navegador lo permita; en iPhone/Safari se muestran instrucciones paso a paso para agregar a la pantalla de inicio. (Instalación mínima, dispositivos)
3. Si no hay conexión y la página pedida no está disponible, se muestra una pantalla "sin conexión" clara, con textos en los idiomas de la app. (Instalación mínima)
4. Con la app ya usada al menos una vez con internet, recargar o abrir desde cero el POS (`/new-sale`) sin conexión carga y permite vender y operar turnos de caja usando la cola existente. (POS y cajas en frío)
5. Las ventas y operaciones de caja hechas sin conexión siguen sincronizándose al volver la red; si hay conflicto (stock, precio, caja cerrada, etc.) se acepta y se marca para revisión, nunca se pierde. (Conflictos)
6. `/dashboard` y el inicio de cada tienda (`operations`) se ven sin conexión en solo lectura con los últimos datos guardados; las acciones que escriben quedan deshabilitadas o con aviso. (Dashboard)
7. Toda pantalla con datos guardados muestra "actualizado hace X", sin límite de antigüedad. (Antigüedad)
8. Tras iniciar sesión con internet se precargan los datos necesarios para POS, cajas y los dos inicios. (Primera vez)
9. Si faltan datos guardados sin conexión, se muestra "todavía no hay datos guardados, conectate una vez" en lugar de un error. (Primera vez)
10. Al cerrar sesión con operaciones pendientes se avisa y se conserva solo la cola; sin pendientes se borran todos los datos guardados del dispositivo. (Sesión)
11. Funciona en Chrome, Edge, Safari y Firefox de celular y escritorio, incluido Safari en iPhone, o se documenta la limitación concreta de cada uno. (Dispositivos)
12. El estado pendiente / sincronizado / rechazado de lo hecho sin conexión es visible para la persona (reutilizando barra y panel del POS y un indicador global). (💡 sugerencia)
13. Los permisos de un empleado se revalidan al volver la red; sin red se usa lo último conocido. (💡 sugerencia, detalle en el plan)
14. Ninguna de las pantallas existentes se rompe con conexión normal, y la tienda pública no cambia de comportamiento. (Alcance)

## Preguntas abiertas ❓

Ninguna de producto. Los detalles técnicos (estrategia de caché, qué se guarda y cómo, uso de `experimental.useOffline`, sesión en frío) los resuelve `feature-plan-writer` y se revisan en el punto de control del plan.
