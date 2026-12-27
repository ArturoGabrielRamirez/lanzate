# Etapa 6a: informe de tests, vuelta 1

## Tests escritos (todos en `__tests__/features/stores/`)

- `shipping-page.test.tsx` (9 casos): sin acceso -> notFound; tienda borrada -> notFound; empleado sin `can_manage_store` -> `StoreAccessDenied` (con nombre y `backHref`, sin montar nada); dueño monta envío y mínimos/impuesto con el id de la tienda; empleado con `can_manage_store` entra; el proveedor real arranca con `initialSection="shipping"` (las dos secciones leen `expanded === 'shipping'`); orden envío antes que mínimos; no monta medios de pago ni MP; `generateMetadata` usa `store.settings.shipping`.
- `settings-redirect-page.test.ts` (3 casos): `settings/page.tsx` lanza `NEXT_REDIRECT` con `/es/stores/<sub>/settings/general`; respeta locale y subdominio (en); nunca devuelve un elemento.
- `payments-accordion-provider.test.tsx` (4 casos): sin `initialSection` abre `payment`; `shipping`; `minimums`; `toggle` cierra y abre otra.
- `settings-shipping-constants-messages.test.ts` (10 casos): `STORE_SETTINGS_SECTIONS.SHIPPING === 'shipping'`, el resto sin cambios y valores únicos; `store.settings.shipping.title|description` existen en es y en; mismas claves; el inglés no es copia; títulos "Envíos y límites" / "Shipping and limits".

## Corridas

Cada archivo en su proceso (`bun test <archivo>`), sin filtros, sin `*.integration.*` ni base de datos:
- los 4 archivos nuevos: 3 + 4 + 10 + 9 = 26 pass, 0 fail;
- regresión `payments-page.test.tsx`: 7 pass, 0 fail (sigue con envío y mínimos).
- Buscados por grep otros tests que usen el proveedor, las constantes o las tarjetas de envío/mínimos: no hay más que estos.
- `bunx tsc --noEmit`: sin errores. `bunx eslint` sobre los 4 archivos: sin avisos.
- dbtests: no corresponden a esta etapa (no se escribieron ni corrieron).

## Hallazgos

Ninguno. No se tocó código de la app.

## Pasos de prueba manual

Qué se ve ya en 6a y qué recién en 6b: `shipping` solo se alcanza escribiendo la URL (no está en el menú, ni en los atajos; eso es 6b); envío y mínimos/impuesto siguen duplicados en Cobros y en `shipping`, y guardan los mismos datos. El sidebar sigue como antes y marca "Pagos".

1. Dueño. Escribir `/es/stores/<tienda>/settings`: redirige a `.../settings/general`. Repetir con `/en/...`: queda en `/en/.../settings/general`.
2. Dueño. Escribir `/es/stores/<tienda>/settings/shipping`: se ven la tarjeta de envío (fijo, gratis) con el acordeón de envío abierto, y la de mínimo, máximo e impuesto. Abrir y cerrar cada acordeón. El título de la pestaña del navegador dice "Envíos y límites" (en inglés: "Shipping and limits").
3. En esa pantalla, cambiar el envío fijo y guardar; recargar: persiste. Cambiar el mínimo o el impuesto y guardar; recargar: persiste.
4. Ir a Configuración -> Pagos: sigue con todo (MP, medios de pago, envío, mínimos, plazos), con "Medios de pago" abierto al entrar. El valor guardado en el paso 3 aparece también acá (mismos datos).
5. Empleado con `can_manage_store`: `.../settings/shipping` abre y puede guardar. Empleado sin ese permiso: pantalla de acceso denegado con enlace de vuelta a la tienda.
6. Subdominio inexistente o tienda cerrada: 404.
7. En el menú de Configuración no aparece "Envíos y límites" (esperado hasta 6b); `K`/atajos sin cambios.
8. Varios dispositivos / mail / impresión / modo avión: no aplican a esta etapa.
