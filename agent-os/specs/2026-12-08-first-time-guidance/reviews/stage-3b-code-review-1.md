# Etapa 3b: revisión de código, vuelta 1

Resultado: **LISTO** (sin bloqueantes ni importantes; 2 menores). Estado de la etapa: `en tests`.

`bunx tsc --noEmit` sin errores fuera de `__tests__/`; `bunx eslint` limpio sobre los archivos de la 3b. Se revisó solo lo de la 3b (el árbol también tiene la etapa 4 sin commitear).

## Puntos críticos

1. **Cuándo aparece.** `handleOpenChange` (`create-store-form-dialog.tsx:59-72`) abre la guía solo con `shouldShow && !hasDraft`. `shouldShow` de `useFirstTimeGuide` exige `isReady` (mounted y `userId !== ''`), `eligible: !hasOwnStore` y marca sin escribir. Cubre `hasOwnStore`, marca puesta, borrador (`name.trim() !== ''`) y `userId` vacío. Con la segunda tienda ni se monta (`{!hasOwnStore && ...}`). Bienvenida: su `click()` diferido cae en el `DialogTrigger`, que llama a `onOpenChange(true)` y entra por la interceptación: bienvenida → diálogo de la tienda → formulario → «Tienda lista». Con la marca puesta va directo al formulario. La bienvenida ya cerró cuando corre el `click()`, así que no se apilan.
2. **«Crear mi tienda».** `GuideDialog.handlePrimary` llama a `onDismiss` (cierra y marca) y la acción (`openDialog`) corre una sola vez, desde `onCloseAutoFocus` o por el temporizador de 400 ms (el ref se vacía en el primero que llega). `reserveStoreCreated` corre en `handleComplete` al enviar, no al abrir, y el tour de la 2B exige `hasOwnStore`, que esta guía niega: no hay interferencia.
3. **Cierres.** «Ahora no», Esc, X y clic afuera llegan a `onDismiss` = `handleGuideDismiss` (`setGuideOpen(false)` + `dismiss()`); ninguno abre el formulario.
4. **Sin gestor.** Correcto: se abre por un clic de la persona, no sola, y el gestor es para guías que aparecen solas. Con `overlay` esperaría su turno y se mostraría sin clic.
5. **Puntos de entrada.** Los cuatro pasan por `CreateStoreForm` → `CreateStoreFormDialog`: `CreateStoreButton` (hero, `FirstStoreCTA`, tarjeta de la grilla) y el trigger oculto del atajo N (`stores-list-keyboard-shortcuts-provider.tsx:29`, un `click()` que entra por el mismo `DialogTrigger`). Nadie más llama a `openDialog` del contexto de tienda (Grep). Con N en una cuenta sin tienda, la guía se abre una vez y la marca la comparten las instancias (`subscribeOnboardingCompleted`). `useDiscardUnsavedMediaOnClose`, `CreateStoreFormContent` y `create-store-form.tsx` no cambiaron.
6. **Veracidad.** La caja es opcional (`CashRegisterMode` DISABLED/OPTIONAL/REQUIRED, `schema.prisma:2340`; el servicio igual crea la «Caja principal», `create-store.service.ts:121`). La dirección, los horarios, el delivery y el retiro están en `Branch` (`address`, `openingHours`, `supportsDelivery`, `supportsPickup`, `deliveryFlatRate`, `deliveryFreeAbove`, `schema.prisma:583-589`). «Tu tienda online» en la tienda es correcto.
7. **UI.** `BaseSurface rounded="none"`, `Badge` global (forma rectangular por defecto), `Text`, `min-w-0`, `flex-wrap`; CSS propio solo de layout. `GuideDialog` trae `description` y `autoFocus` en el botón principal. No se tocó `Item`.
8. **Textos.** `es` y `en` en paralelo, voseo, tono cálido. Todas las claves nuevas (`storeModel.*`, `optionalBadge`, `welcome.*`) se usan; `mainBadge` se conserva y se usa. La nota «(opcional)» no contradice al diagrama; `storeCreated.created` no cambió.
9. **Zonas de Arturo.** `features/stores/components/create-store-form/create-store-form-dialog.tsx` (modificado), `features/stores/components/guides/store-model-dialog.tsx` (nuevo), `features/stores/types/components.ts`, `features/onboarding/guides/constants/guide-ids.constants.ts`, `features/onboarding/guides/components/concept-explainer.tsx` (solo `StoreBranchDiagram`), `features/dashboard/components/dashboard-welcome-dialog.tsx` (solo íconos), `messages/es.json` y `messages/en.json`. Todo está nombrado en spec §11. Sin servidor, migración, Prisma, POS ni tienda pública.

## Hallazgos

1. **menor**, `features/onboarding/guides/components/concept-help-button.tsx:35` (panel `max-h-[30dvh]`). El diagrama de tres cajas en columna mide unos 340-360 px; a 30dvh (240 px en una pantalla de 800 px) el panel hace scroll interno y la caja «Opcional» queda abajo, fuera de la vista inicial. El paso no se come (el panel está acotado) y la nota del paso 1 ya dice «(opcional)». Propuesta: aceptarlo y probarlo a mano en pantalla baja (prueba manual 7); si molesta, subir a `max-h-[40dvh]` solo para `storeBranch`. No es de la 3b obligatoriamente.
2. **menor**, `agent-os/specs/.../spec.md` §4.8 (línea 184) dice que `storeBranch.note` no se cambia, pero la tarea y Q-3b (b) lo cambiaron. Ya anotado en «Lo que cambió al implementar»; sin acción del implementador.

## Documentación puesta al día

- `tasks.md`: etapa 3b y tabla en `en tests`.
- `spec.md`: sección «Etapa 3b (revisión de código 1)» en «Lo que cambió al implementar».
- `agent-os/refactor-log.md`: fila de la 3b.
- `agent-os/legal/06`: la fila de marcas de `localStorage` es genérica (no lista nombres), no hace falta tocarla.

## Pendiente para el tester

Faltan los tests de la 3b (`store-model-dialog.test.tsx`, `welcome-to-store-model.test.tsx` y la actualización de los existentes), según `tasks.md`.
