# Etapa 4: tests, vuelta 3 (ajuste del cartel «Agregar variantes» y del toast)

## Cambios cubiertos
1. `ProductCreatedCallout` monta un `EditProductForm` en el paso 3 con un disparador oculto y le pasa a `ListBanner` la acción «Agregar variantes». Sin `canEdit` o sin `storeId` no monta el formulario ni muestra la acción. Mensaje nuevo en es y en.
2. `product-admin-detail-page-fetcher.tsx`: con `isFirstProduct` llama a `getCanUpdateProductsService` y `getCanManageStockService`; si no, no los llama.
3. El botón «Ver producto» del toast pasó a `variant="ghost" size="sm"` con `border border-border`.

## Tests escritos o ajustados
- `__tests__/features/products/components/product-admin-detail-page-fetcher.test.tsx` (14 casos, 7 viejos + 7 nuevos). Servicios simulados en la capa de servicios, sin base. Casos nuevos:
  - primer producto: llama a ambos con el subdominio y pasa las respuestas;
  - solo sin editar;
  - solo sin stock;
  - sin ninguno;
  - con 2 y con 5 productos: ninguno se llama y ambos van en `false`;
  - sin `storeId`: ninguno se llama.
- `__tests__/features/products/components/product-created-callout.test.tsx` (20 casos, 7 viejos + 13 nuevos). `EditProductForm` real necesita datos del servidor y un diálogo pesado, así que lo reemplacé por un marcador. El marcador expone `section`, `productId`, `storeId`, `subdomain` y `canManageStock`, y abre (`form-open`) cuando se hace click en su disparador. Casos nuevos:
  - con `canEdit` y `storeId`: se ve la acción y el formulario se monta con `section` 3 y las props correctas;
  - `canManageStock` false se propaga;
  - click en la acción abre el formulario;
  - el disparador está oculto y con `tabIndex` -1;
  - sin `canEdit`, con `canEdit` por defecto, con `storeId` vacío y con `storeId` indefinido: sin acción ni formulario, pero el cartel se ve;
  - no es primer producto: no se monta el formulario;
  - al cerrar el cartel se va el formulario;
  - texto es nuevo;
  - texto en inglés (título, mensaje y acción);
  - paridad es/en de las claves de `productCreated` (la clave `addVariantsAction` incluida), todas no vacías.
- `__tests__/features/products/components/create-product-form-content.test.tsx` (14 casos): caso nuevo «the action is the outlined ghost small Button, no longer the primary one». Compara las clases con un `Button` de referencia ghost/sm/border-border y con uno primario renderizados con el propio componente global, así no depende del texto de las clases. Siguen pasando los casos de `toast.dismiss` y de navegación.
- `product-admin-detail-content`: no tiene test propio, solo se cubre el paso de props desde el fetcher. Queda como observación menor.

## Corridas
- `bun test` archivo por archivo sobre 158 archivos: todos los de las etapas 1, 2A, 2B, 3, 3b y 4 y los de onboarding, products, stores, dashboard-welcome, add-product y create-store. Sin `*.integration.*` ni `dashboard/integration.test.tsx`, y sin `bun run test`. Resultado: 155 pasan. Fallan 3, que no son de esta etapa:
  - `stores/store-basic-info-messages.test.ts` («basicInfo has the same keys»): `messages/*.json` trae `tag` y `unsaved` en `store.settings.general.basicInfo`, que la lista de claves del test no conoce. Esas claves no están en el diff sin commitear, así que vienen de antes.
  - `stores/branch-payment-methods.actions.test.ts` y `stores/branch-payment-methods-collection-data.action.test.ts`: falla un `expect(...).toBe`. Es del área de métodos de pago por sucursal, que esta etapa no toca.
- `bun test` de los 3 archivos tocados: 14, 20 y 14 casos, 0 fallas (el segundo, vuelto a correr tras corregir tipos).
- `bunx tsc --noEmit`: sin errores en los 3 archivos de test tocados (arreglé un error propio de tipos en el callout).
- `bunx eslint` sobre los 3 archivos: limpio.
- dbtests: no aplican a este ajuste (no hay escritura en base).

## Hallazgos
Ninguno bloqueante en el código del ajuste. Tres fallas ajenas, de las que no se ocupa esta etapa, listadas arriba (`store-basic-info-messages`, `branch-payment-methods*`). Conviene avisar a quien tenga abierto ese trabajo.

## Pasos de prueba manual NUEVOS
Servidor ya levantado, en `/es/stores/<subdominio>/products/<id del producto>`.

1. Con el dueño, en una tienda con **un solo producto** (creá uno si hace falta; borrá la marca del navegador si ya cerraste el cartel):
   - Abrí el detalle del producto. Tiene que verse el cartel «Ya cargaste tu primer producto» con el mensaje nuevo («…Este producto ya tiene la suya; podés sumar más cuando quieras.») y el botón «Agregar variantes».
   - Tocá «Agregar variantes»: se abre el formulario de editar producto directamente en el paso 3 «¿Cómo lo vendés?», no en el paso 1. Cerralo sin guardar y comprobá que el cartel sigue ahí.
   - Cerrá el cartel con la X: no vuelve al recargar.
2. Con un empleado **sin permiso de editar productos** (con permiso de ver), en la misma tienda con un solo producto: el cartel se ve, pero **sin** el botón «Agregar variantes».
3. Con un empleado con permiso de editar pero **sin** permiso de stock: el botón está, y en el paso 3 los campos de stock no deben dejarse editar.
4. Con una tienda de 2 o más productos: el detalle no muestra el cartel.
5. Cambiá el idioma a inglés: el cartel dice «You added your first product…» y el botón «Add variants».
6. Toast «Ver producto» (tienda sin productos, creá el primero):
   - Al guardar aparece el toast de éxito con el botón «Ver producto». Ahora es un botón de contorno chico que hereda los colores del toast, ya no es relleno primario.
   - Pedile al usuario que confirme que **ya no se ve raro**, en tema claro y en oscuro, también en celular.
   - Tocá el botón: el toast se cierra y va al detalle del producto.
7. Sin conexión (modo avión): abrí el detalle ya cargado y tocá «Agregar variantes». El formulario se tiene que abrir si ya estaba cargado; si no puede traer los datos del producto, el aviso de error debe ser claro y no dejar la pantalla en blanco. Anotá lo que veas.
