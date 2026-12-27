# Etapa 6, tests, vuelta 1

Resultado: todo pasa. Estado de la etapa: **lista para QA manual**. Dbtests: no corresponden (la etapa no toca la base). Sin integration.

## Tests escritos (un `bun test <archivo>` por archivo)
- `__tests__/features/offline/read-serve-info.test.ts` (8): pide `GET_SERVE_INFO`; `fromCache:true` con su `savedAt` (o `null` si falta o no es string); `false` aunque venga `savedAt`; sin service worker; respuesta sin sentido; reloj adelantado no cambia nada.
- `__tests__/features/offline/offline-freshness-store.test.ts` (6): arranque "no es copia"; publica copia con ruta; notifica solo en cambios; `clear`; baja de suscripción.
- `__tests__/features/offline/offline-freshness-stamp.test.tsx` (13): sello (no dibuja nada, pregunta una vez, publica la copia con ruta sin locale, `false`, falla del lector, respuesta tardía tras desmontar) y `SavedCopyBanner` (con conexión y página fresca: sin franja; **reloj adelantado 10 min con conexión: nunca franja**; copia sin conexión: título + "hace 5 minutos" + "Solo lectura" sin botón; copia con conexión: sin "Solo lectura", "Actualizar" recarga; edad sale de `savedAt` (3 días); copia sin `savedAt`: sin franja; copia de otra ruta: sin franja; desmontar borra la respuesta).
- `__tests__/features/offline/saved-data-banner.test.tsx` (extendido, 6 nuevos): variante `copy` en es y en, `readOnly` solo en `copy`, "Actualizar" solo con `onRefresh`, paridad de claves `offline.saved`.
- `__tests__/features/offline/use-offline-write-guard.test.tsx` (4): con red sin tooltip; sin red con tooltip es/en; sigue los eventos.
- `__tests__/features/offline/offline-page-content.test.tsx` (extendido, 7 nuevos): `noDataYet` en dashboard y home de tienda sin copia; con copia (incluso en otro idioma) mensaje genérico; página no guardada (`/profile`) genérico; sin respuesta del worker genérico; botones se mantienen; clave en es/en.
- `__tests__/features/dashboard/new-store-card.offline.test.tsx` (4): habilitado con red; sin red deshabilitado y tooltip "Necesita conexión" (hover); el clic no abre el diálogo; sigue offline/online.

## Test preexistente arreglado
`__tests__/features/layout/private-shell.test.tsx` fallaba con "Export named 'notFound' not found in module next/navigation": el test mockea `next/navigation` solo con `redirect`, y `OfflineBootstrap` (sin mock) carga acciones de ventas reales que importan `notFound`. Fix solo del test: `mock.module` de `offline-bootstrap` y `offline-freshness-stamp` (hojas cliente que el shell nunca renderiza en el test). Resultado: 10 pass. Código de la app sin tocar.

## Corridas
- Los 7 archivos nuevos/extendidos y `private-shell`: 0 fail.
- Todos los `__tests__/features/offline/*`, `dashboard/*` (sin integration), `layout/*`, `stores/*` y `stores/components|hooks/*` (sin integration, sin dbtest), y los que nombran stale-shifts/branch-edit/edit-store-images/saved-data-banner: 0 fail salvo los 3 de abajo.
- `bunx tsc --noEmit`: 0 errores. `bunx eslint` sobre los tests tocados: limpio (se corrigió el orden de imports con `--fix`).
- dbtests: no ejecutados ni necesarios (sin base).

## Hallazgos (no bloqueantes, preexistentes, ajenos a la etapa)
1. `stores/branch-payment-methods.actions.test.ts` (1 fail) y `branch-payment-methods-collection-data.action.test.ts` (1 fail): `getBranchPaymentMethodsAction` devuelve `hasError: true` esperando `false`. La etapa no toca esos archivos.
2. `stores/store-basic-info-messages.test.ts` (1 fail): `basicInfo` tiene `tag` y `unsaved` en un solo idioma. El diff de mensajes de la etapa solo agrega `copyTitle`.
3. Del code review (menores, sin test): `saved-copy-banner.tsx:26` limpia al montaje simulado del modo estricto; `edit-store-images-button` aplica `disabled` solo si el disparador lo entiende (el clic igual se bloquea).
- Sin cubrir con test propio: botones `branch-edit-button`, `edit-store-images-button` y `stale-shifts-card` (misma guarda `useOfflineWriteGuard` ya probada); van en la prueba manual.

## Pasos de prueba manual (servidor levantado, build con service worker; usuario dueño con una tienda)
1. Con conexión: abrir `/es/dashboard` y `/es/stores/<subdominio>/operations`. Se ven como siempre, sin franja; "Crear tienda" habilitado.
2. Con ambas ya visitadas y esperando unos segundos a que termine la precarga: DevTools, Network, Offline; recargar cada una. Tiene que verse la franja "Estás viendo una copia guardada · Actualizado hace X · Solo lectura..." con X acorde a la última vez que se abrió con red.
3. Offline en `/es/dashboard`: "Crear tienda" deshabilitado; pasar el mouse muestra "Necesita conexión"; el clic no abre nada. En la home de operaciones: "Editar sucursal" (checklist y aviso de medios de pago), subir logo y portada, y "Cerrar turno" (si hay turnos viejos) deshabilitados con el mismo tooltip.
4. Perfil de Chrome nuevo (o borrar datos del sitio), Offline, abrir `/es/dashboard`: pantalla "Sin conexión" con "Todavía no hay datos guardados. Conectate una vez...". Repetir con `/es/stores/<subdominio>/operations`.
5. Volver a Online y recargar: la franja desaparece, los botones se habilitan y los datos son nuevos. Sin recargar, al volver la red los botones se habilitan solos.
6. Con conexión, adelantar el reloj del sistema 10 minutos y recargar `/es/dashboard`: **no** aparece la franja.
7. Con la franja visible y red lenta (Throttling Slow 3G, página servida de copia): si hay conexión aparece "Actualizar" y recarga.
8. Offline en el dashboard, navegar por enlaces internos a otra pantalla guardada y volver: la franja no queda pegada a una copia vieja ni aparece en una ruta que no sea la del primer documento.
9. Cambiar a inglés (`/en/dashboard`, ya visitado): franja "You are viewing a saved copy · Updated ... ago · Read only..." y tooltip "Needs a connection".
10. Visual: la franja no tapa el encabezado en celular (ancho 375) ni en escritorio; varios dispositivos: abrir el dashboard en un segundo aparato con red y comprobar que no hay franja.
11. Sin mail ni ticket en esta etapa.
