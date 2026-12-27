# Etapa 4: revisión de código, vuelta 2

Informe del agente `feature-code-reviewer`. Lo transcribe el coordinador porque el agente no pudo crear archivos de informe en su entorno. Revisa solo la corrección de `stage-4-code-review-1.md` (hallazgos 1 y 5).

## 1. Resultado

**LISTO.** Sin bloqueantes ni importantes. La etapa 4 pasa a `en tests`.

Verificación del revisor: `bunx tsc --noEmit` sin errores; `bunx eslint` sobre los 4 componentes sin avisos; `bun test __tests__/features/product-expiry/activation-messages.test.ts`: 17 pasan, 0 fallan; paridad es/en de `store.productExpiry.activation` comparada con un script: 0 claves distintas en cada sentido.

## 2. Hallazgo 1 de la vuelta 1: resuelto

- Un grep real de `className=` en los 4 componentes da exactamente 7, idénticos a los aceptados en la vuelta 1:
  - `expiry-activation-wizard.tsx:55` (`flex flex-col gap-4 pb-2`) y `:83` (`grid … sm:grid-cols-[1fr_auto]`).
  - `expiry-activation-orders-step.tsx:43` (`flex flex-col gap-1.5`), `:45` (`flex items-center gap-2`) y `:61` (`flex list-disc … pl-5`).
  - `expiry-activation-gap-card.tsx:57` (`flex flex-col gap-4`) y `:59` (`grid … sm:grid-cols-[7rem_1fr_1fr_auto]`).
  - `expiry-activation-blocked-step.tsx`: ninguno.
- `descriptionClassName="whitespace-normal overflow-visible"` aparece 4 veces (blocked-step `:29` y `:42`, orders-step `:40`, wizard `:79`). Es válido: lo documenta `agent-os/refactor-log.md:89` y lo usan `billing/components/plan-limit-overage-banner.tsx:50` y `post-payment-banner.tsx:89`.
- `ItemProps` extiende `BaseSurfaceProps` (variant, rounded, padding, role); `descriptionClassName` está en `item.types.ts:34` e `iconVariant` en `item.tsx`. `role="status"` llega al DOM porque `...props` se esparce en el `<div>` raíz (con y sin animación).
- Un `Item` con solo `description`: no se renderiza el span de label (`label &&`) ni queda un `mt-0.5` vacío. El nombre accesible es el texto.

## 3. Contenido: sin cambios

- Aviso de pedidos: conserva los 5 puntos (`ordersPoint1..5`), `#NNNN` con `StatusBadge` + `ORDER_PAYMENT_STATUS_TONE`, «y N más», sin clientes ni importes.
- Aviso bloqueante: usa `blockedAdjustStock` («Ajustar stock»), sin «Igualar a los lotes».
- `tooManyGaps`, `gapChangedNotice` y `blockedCause.*` salen de las mismas claves.
- La description unida («destino: causa remate») se lee bien en es y en.

## 4. Hallazgo 5 de la vuelta 1: resuelto

- (a) `expiry-activation-gap-card.tsx:49`: `Text` con `aria-live="polite"`; `Text` esparce `...props` al elemento.
- (b) `expiry-activation-gap-card.tsx:96`: `aria-label="Quitar · destino"` junto al tooltip `removeLot`. `Button` esparce `...props` (`button.tsx:148`); el tooltip es visual y el nombre accesible lleva el destino. No se pisan.
- (c) `sameDatePast` existe en `messages/es.json:4201` y `messages/en.json:4192`. `InputField` admite `errorMessage` (`input-field.tsx:104`, con `aria-invalid`). Se calcula derivado de `form.sameDate < preview.today`, así que se limpia solo al cambiar la fecha.

## 5. Textos y alcance

- JSON válido, mismas claves en es y en, todas usadas. Las `blockedCause.*` se arman con `blockedCause.${gap.cause}` y ese uso es correcto. No se usa ninguna clave inexistente.
- El diff no muestra cambios fuera de lo esperado: los 4 componentes y los dos JSON. El hook y los borradores no cambiaron en esta corrección.

## 6. Hallazgos

Ninguno bloqueante ni importante.

- **menor, aceptado:** se pierde la negrita del destino en los avisos bloqueantes (`expiry-activation-blocked-step.tsx:41`), porque el label de `Item` se trunca y el catálogo no ofrece rich text.

## 7. Preguntas

Sin nuevas. Siguen abiertas, para Horacio, las dos de la vuelta 1: el remate «Ajustar stock» en `BRANCH_CLOSED`, `VARIANT_ARCHIVED` e `INVENTORY_NOT_TRACKED` (no bloquea) y el nombre de la sección en `ordersPoint5` («Vencimientos» frente a «Lotes»).

## 8. Documentación

`tasks.md`: etapa 4 en `en tests`. `spec.md`, «Lo que cambió al implementar → Etapa 4»: una línea sobre `Item` en lugar de `BaseSurface`, por qué quedan 7 `className` y los tres cambios de accesibilidad y error de fecha. `refactor-log.md` no necesita fila nueva: se usan globales ya catalogados.

## 9. Archivos tocados por la revisión

- `tasks.md`
- `spec.md`
