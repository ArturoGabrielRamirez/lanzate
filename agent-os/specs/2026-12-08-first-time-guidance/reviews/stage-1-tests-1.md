# Etapa 1 - tests, vuelta 1

Resultado: LISTO. Sin hallazgos sobre el codigo de la app.

## Tests escritos (`__tests__/features/onboarding/guides/`)
- `onboarding-storage.test.ts` (10): marcar/leer/borrar, formato de clave, por usuario y por tour, notificacion en la misma pestana y por evento `storage`, baja de la suscripcion; con `localStorage` que lanza: leer no lanza, dismiss cierra igual (Set de memoria) y notifica, reset reabre, borrar sin memoria residual.
- `is-recent-account.test.ts` (7): ventana de 14 dias, limite estricto, ISO, null/undefined/vacio/invalida.
- `guide-manager-provider.test.tsx` (12): gana la menor prioridad (incluida `storeCreated` 5), empate al primero, `release` pasa al siguiente, claim idempotente, cambio de prioridad, desmontaje retira el reclamo, valor inocuo fuera del proveedor.
- `use-first-time-guide.test.tsx` (15): elegible/no, marca puesta, sin userId no esta listo, dismiss unico que escribe, reset, dos instancias sincronizadas, flags por guia, cambio de elegibilidad; overlay: prioridad, turno al siguiente tras dismiss, desmontaje libera, fuera del gestor nunca se muestra.
- `guide-dialog.test.tsx` (11): Esc, X, clic afuera y "Ahora no" llaman a `onDismiss`; la accion principal llama primero a `onDismiss` y `onClick` corre una sola vez y despues (aun con autofocus + temporizador); "Ahora no" nunca corre la accion; etiqueta propia; cerrado no renderiza.
- `onboarding-provider.test.tsx` (9): contexto con los campos nuevos (defaults en falso), gestor montado sobre el host, `onComplete`/`onSkip` de `OnboardingTourHost` marcan el tour correcto (dashboard/operations) y liberan solo su turno, nombre nulo no hace nada. `nextstepjs` se reemplaza por un stub que expone los props.

## Corridas (archivo por archivo con `bun test <archivo>`, ningun filtro, ningun `.integration.`)
- Los seis archivos nuevos: 64 pass, 0 fail.
- `private-shell.test.tsx`: 15 pass. `user-avatar-menu-logout.test.tsx`: 7 pass.
- `bunx tsc --noEmit`: sin errores en onboarding/guides. `bunx eslint __tests__/features/onboarding`: limpio.
- dbtests: la etapa no los necesita (no toca la base).

## Notas
- La memoria en proceso de `onboarding-storage` sobrevive a `localStorage.clear()`; los tests usan usuarios distintos por caso (en el test del provider fallo una vez por eso, era del test).
- Menor: el test de "clic afuera" depende de un `setTimeout` de 20 ms (Radix registra el listener en el siguiente tick).

## Prueba manual
La etapa no cambia nada visible. Regresion minima (cuenta con tienda, escritorio y celular):
1. `/dashboard` con cuenta nueva sin la marca `onboarding-tour-completed-dashboard-<id>`: el tour arranca igual que antes (intro, crear tienda si no hay tienda, Navi, Nueva venta, atajos). Terminarlo y recargar: no vuelve. Repetir y saltearlo con "Saltar": tampoco vuelve.
2. Menu del avatar -> "Repetir recorrido": navega y arranca como antes.
3. Entrar a Operaciones con la marca `operations` borrada: el tour de operaciones arranca solo y al terminar o saltar no vuelve.
4. Shell: menu lateral, cabecera, avatar y cierre de sesion se ven y funcionan igual; sin errores en la consola.
5. Opcional: DevTools -> Application -> Local Storage: las claves `onboarding-tour-completed-*` mantienen su formato.
La auditoria opcional con cuenta nueva (tasks.md, etapa 1) no condiciona el cierre.
