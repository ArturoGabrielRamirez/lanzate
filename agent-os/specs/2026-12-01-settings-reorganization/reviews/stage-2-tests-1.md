# Etapa 2: tests, vuelta 1

Resultado: LISTO PARA QA MANUAL. Sin hallazgos bloqueantes.

## Tests escritos (todos con `render-with-intl`, sin mockear `next-intl`)

- `__tests__/features/stores/components/settings/general-settings-content.test.tsx` (8 casos; acción y `sonner` mockeados)
  - `isEnabled: true` -> interruptor apagado; `isEnabled: false` -> encendido.
  - Encender llama a la acción con `isEnabled: false` y `storefrontEnabled` intacto; apagar, con `isEnabled: true`.
  - Si la acción falla: el interruptor vuelve al estado anterior y sale el toast de error (sin toast de éxito).
  - El interruptor del storefront no cambia `isEnabled` (y el de pausa sigue encendido).
  - Textos: es ("Pausar operaciones del equipo", sin "Tienda habilitada") y en ("Pause team operations", con un `NextIntlClientProvider` en inglés anidado).
- `__tests__/features/stores/components/store-card-paused.test.tsx` (5 casos)
  - Completa (ancho 1400): `isEnabled: false` muestra "pausada" (y no "deshabilitada"); `true` no.
  - Compacta (ancho 600): `false` muestra la letra "P" y no la palabra; `true` no; empleado en tienda pausada muestra "E" y "P".
- `__tests__/features/stores/components/store-header-visual-paused.test.tsx` (3 casos; solo se mockea `StoreHeaderToolbar`)
  - Dueño + pausada: insignia visible. Empleado + pausada: no. Dueño + normal: no.
- `__tests__/features/stores/store-paused-messages.test.ts` (29 casos, es y en)
  - Existen `store.settings.general.pauseTeam.*`, `store.header.pausedBadge|pausedTooltip`, `store.storeCard.pausedBadge|pausedTooltip`, `errors.store.disabled`.
  - Ya no existen `store.settings.general.isEnabled`, `store.header.disabledBadge|disabledTooltip`, `store.storeCard.disabledBadge`.
  - `errors.store.disabled` ya no dice "deshabilitad(a)" / "disabled" y dice "pausa" / "paused".
  - Siguen las claves "disabled" ajenas a la obra; la letra compacta es "P" en ambos idiomas.

## Corridas (cada archivo en su propio proceso con `bun test <archivo>`)

Nuevos: 8 + 5 + 3 + 29 = 45 casos, todos pasan.
Siguen pasando sin modificar:
- `__tests__/features/stores/check-store-access.test.ts`: 15 pasan (caso `DISABLED` incluido).
- `__tests__/features/stores/components/store-card-hint.test.tsx`: 4 pasan.
- `__tests__/features/product-expiry/activate-expiry-with-lots.action.test.ts`: 14 pasan.
- `__tests__/features/product-expiry/get-expiry-activation-preview.action.test.ts`: 10 pasan.

No se usó ningún filtro (`bun run test <filtro>`): se corrieron los archivos nombrados por ruta. No se corrió ningún `*.integration.*`, `*.pos-integration.*` ni `*.dbtest.ts`; no hay dbtests en esta etapa. `TEST_DATABASE_URL` no está definida.
`bunx tsc --noEmit`: sin errores. `bunx eslint` sobre los 4 archivos de test: sin avisos.

## Hallazgos

Ninguno. Nota: no se verifica el texto del tooltip de las insignias (el contenido del tooltip solo se monta al pasar el cursor); queda en la prueba manual.

## Prueba manual (dueño, salvo donde se indica)

1. `/es/stores/<tienda>/settings/general`: la tarjeta "Acceso a la tienda" muestra "Pausar operaciones del equipo" (apagado) y "Storefront habilitado". Leer la descripción: aclara que el dueño y la tienda online no se ven afectados. No debe aparecer "Tienda habilitada".
2. Encender "Pausar operaciones del equipo": toast "Configuración guardada". En el encabezado de la tienda aparece la insignia "pausada"; pasar el cursor: tooltip "Las operaciones del equipo están en pausa. Vos seguís operando; reactivalas en Configuración › General."
3. `/es/stores` ("Tus tiendas"): en escritorio la tarjeta muestra "Pausada"; achicar la ventana a menos de 1024 px: tarjeta compacta con un círculo "P" (tooltip "Operaciones del equipo en pausa"). Recargar la página para verificar que persiste.
4. Con un empleado (permiso de gestión de tienda o cualquiera) y la tienda en pausa: intentar una acción (por ejemplo crear una sucursal). Debe fallar con "Las operaciones del equipo están en pausa en esta tienda. Contactá al dueño para más información." El empleado no ve la insignia en el encabezado. Con el dueño todo anda igual.
5. Con la tienda en pausa, abrir la tienda online (`/s/<subdominio>`): sigue abierta y se puede comprar.
6. Apagar el interruptor: el empleado vuelve a operar y la insignia desaparece (encabezado y lista).
7. Simular error de guardado (modo avión del navegador, DevTools > Network > Offline) y tocar el interruptor: sale "Error al guardar la configuración" y el interruptor vuelve a su posición anterior.
8. Con el cargando de la pantalla (recarga con red lenta): el esqueleto muestra "Pausar operaciones del equipo" como título de la fila.
9. Cambiar el idioma a inglés (Perfil) y repetir 1 a 4: "Pause team operations", "paused"/"Paused", mensaje en inglés ("Team operations are paused in this store...").
10. Visual: revisar que la insignia roja no rompa el encabezado en pantalla angosta.
