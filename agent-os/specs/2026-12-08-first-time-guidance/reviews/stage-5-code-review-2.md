# Etapa 5: revisión de código, vuelta 2

Resultado: LISTO (sin bloqueantes ni importantes). La etapa pasa a `en tests`.

Alcance: solo la corrección del hallazgo 1 de la vuelta 1.

## Verificado

- **Cableado.** `onCreated?: () => void` se agregó a `CreateProductFormProps` y `CreateProductFormDialogProps`. `CreateProductForm` lo pasa al diálogo. El diálogo llama `markSaved()` y después `onCreated?.()`, así que el descarte de medios sin guardar sigue igual. `FirstProductCallout` pasa `() => router.refresh()`, con `useRouter` de `@/i18n/navigation`.
- **El toast no se pierde.** `create-product-form-content.tsx` (líneas 110-135) muestra el toast antes de `onCreated?.()`. El toast lo dibuja el `Toaster` global de Sonner, no la tarjeta. Si la tarjeta se desmonta, el toast y su botón «Ver producto» siguen en pantalla. El `router.push` del botón usa el `router` capturado, que es estable.
- **El cierre del diálogo no se rompe.** `router.refresh()` es asíncrono. `closeDialog()` y `reset()` corren de forma síncrona justo después de `onCreated`, antes de que llegue el HTML nuevo. Cuando la tarjeta devuelve `null` con `productCount > 0`, el diálogo ya está cerrado. El `setIsSubmitting(false)` del `finally` sobre un proveedor desmontado no produce error en React 18 o posterior.
- **El cartel «producto creado»** (`ProductCreatedCallout`) está en la página de detalle del producto. Esta corrección no lo toca.
- **Los demás usos no cambian.** `onCreated` es opcional y solo lo pasa `FirstProductCallout`. `add-product-button-gate.tsx`, `product-list-container.tsx` y `store-header-toolbar.tsx` (2 usos) no lo pasan, y su comportamiento es el mismo. No se tocó la acción compartida `create-product.action.ts`, como proponía el informe 1.
- **Chequeos.** `bunx tsc --noEmit` no da errores fuera de `__tests__/`. Los errores de `size` en los tests ya estaban anotados en la vuelta 1, y `feature-tester` los arregla. `bunx eslint` sobre los 4 archivos no marca nada en ellos. Marca 2 errores de `react-hooks/immutability` en `steps/options-variants-step.tsx`, que no está en la lista de archivos tocados y que esta etapa no cambió.

## Hallazgos

Ninguno bloqueante ni importante.

- **Menor, sugerencia para `feature-tester`.** Agregar un test que compruebe que `onCreated` se llama al crear y que `FirstProductCallout` llama a `router.refresh`.

## Documentación

- `tasks.md`: `Estado` de la etapa 5 pasa a `en tests`.
- `spec.md`, `agent-os/refactor-log.md`, `audits/` y `docs/`: sin cambios nuevos. La prop `onCreated` es opcional y no es un componente nuevo.

## Preguntas para el usuario

Ninguna.
