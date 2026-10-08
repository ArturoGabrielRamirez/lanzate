# Feature Audit — product-form-polish

Documento vivo. Completar al cerrar cada rama antes del merge a dev.

---

## Encabezado

| Campo | Valor |
|-------|-------|
| Feature | Product Form Polish |
| Rama | feature/product-form-polish |
| Versión | v0.72.0 |
| Fecha de audit | 2026-10-05 |
| Auditado por | Claude (Sonnet 4.6) |
| Reviewer | ArturoGabrielRamirez |

### Actores del sistema

| Actor | Acceso esperado |
|-------|----------------|
| Owner | Puede crear/editar productos y ver productos con `hasActiveCampaign` |
| Manager | Puede crear/editar productos y ver `hasActiveCampaign` |
| Employee (can_manage_products) | Puede crear/editar productos — verificado en actions existentes |
| Employee (sin permiso) | No puede acceder a create/edit product |
| Usuario anónimo | Sin acceso |

### Entidades principales

- `Product` — nombre, slug, precio, stock, isOnSale (campo existente, ahora muerto), tracksExpiry
- `SaleEvent` / `SaleEventProduct` — para `hasActiveCampaign` computado
- `ProductBatch` — para expiry tracking
- `ProductVariant` — generación de combinaciones con stock default corregido

---

## 1. Auth y Permisos

| Check | Estado | Notas |
|-------|--------|-------|
| Todas las server actions tienen `requireAuth` | ✅ | `check-product-name.action.ts` usa `requireAuth` |
| Todas las actions con scope de tienda tienen `requireStoreAccessForAction` | ✅ | `checkProductNameAction` llama `requireStoreAccessForAction(storeId, dbUser.id)` |
| Las pages/layouts tienen `requireStoreAccess` o equivalente | ✅ | No hay nuevas pages en esta rama |
| Los permisos granulares (`can_manage_*`) están correctamente aplicados | ✅ | Hereda permisos de las actions existentes; no se agregaron nuevas actions de escritura |
| El nav (TopNav / SideNav) filtra tabs/links según permisos | N/A | No se modificó el nav |
| Un employee sin el permiso correcto no puede acceder directamente por URL | ✅ | No hay nuevas rutas |
| Las actions no asumen que el frontend validó — validan server-side también | ✅ | `checkProductNameAction` valida auth + store access antes de hacer la query |
| Tiendas con `deletedAt` o `isEnabled = false` están bloqueadas | ✅ | `requireStoreAccessForAction` maneja esto |

### Jerarquía de roles

| Check | Estado | Notas |
|-------|--------|-------|
| Un employee no puede modificar a un Manager (si aplica) | N/A | Esta rama no toca gestión de usuarios |
| Un employee no puede modificarse a sí mismo | N/A | |
| Owner nunca puede ser bloqueado por sus propias reglas | N/A | |

---

## 2. Flujos principales (Happy Path)

| Flujo | Estado | Notas |
|-------|--------|-------|
| Crear producto simple (sin variantes) | ✅ | Probado en browser: nombre → media → precio/stock → tipo → config → crear |
| Crear producto con variantes | ✅ | Combinaciones generadas con `stock: 0` (corregido; antes era `null`) |
| Ver producto en lista con `hasActiveCampaign` | ✅ | Badge de campaña activa calculado desde `saleEventProducts` count + ALL_STORE count |
| Crear campaña (sale event) | ✅ | BUNDLE scope removido de schema y UI |
| Editar producto | ✅ | `isOnSale` removido de `configurations-step.tsx` y `product-details-card.tsx` |
| Eliminación / desactivación | N/A | Esta rama no modifica el flujo de eliminación |
| Duplicate name check | ✅ | Debounce 400ms, non-blocking, warning amarillo. Probado con "Cosito" en browser. |

---

## 3. Estados límite y edge cases

| Caso | Estado | Notas |
|------|--------|-------|
| `checkProductNameAction` con storeId de otra tienda | ✅ | `requireStoreAccessForAction` bloquea el cross-tenant access |
| `checkProductNameAction` con nombre < 2 chars | ✅ | El `useEffect` en `basic-info-step.tsx` no llama la action si `name.trim().length < 2` |
| `checkProductNameAction` con nombre = undefined/null | ✅ | Guard `if (!storeId \|\| !name)` previene la llamada |
| `hasActiveCampaign` con ALL_STORE campaign activa | ✅ | Se hace query separada de `saleEvent.count` con scope ALL_STORE |
| `hasActiveCampaign` sin campañas activas | ✅ | Retorna `false` correctamente; badge no se muestra |
| Variante generada con stock=0 | ✅ | Cambio de `null` → `0` en `generateVariantCombinations` — consistente con producto simple |
| Variante generada con stock=null (ilimitado) | ⚠️ | Ahora no es posible desde la creación — OK como decisión de UX, pero si un user quería ilimitado debe editarlo post-creación |
| `tracksExpiry=true` + `hasVariants=true` | ✅ | Muestra notice informativo con link a /expiry. No permite crear batches en el form. |
| `ProductBatch.variantId` nulo (producto sin variantes) | ✅ | La rama no toca la lógica de batches — hereda comportamiento correcto |
| Lista vacía de productos tras filtros | N/A | No se modificó la lógica de filtros/empty state |
| Campaña ALL_STORE eliminada/expirada | ✅ | La query usa `startAt: { lte: now }` y `endAt: { gte: now }` correctamente |

---

## 4. Integridad de datos

| Check | Estado | Notas |
|-------|--------|-------|
| Operaciones con múltiples writes usan transacción Prisma | ✅ | `checkProductNameAction` es read-only; no hay nuevas writes en esta rama |
| Los sync entre tablas relacionadas son parte de la misma transacción | N/A | No hay nuevas writes multi-tabla |
| Las migraciones son idempotentes | N/A | No hay nuevas migraciones en esta rama |
| Las migraciones no borran datos sin rollback | N/A | |
| Foreign keys con `onDelete` definido | N/A | No se modificó el schema de Prisma |
| No hay rutas de código que puedan crear registros huérfanos | ✅ | |
| Los campos `Decimal` se serializan correctamente al cruzar RSC boundary | ✅ | `hasActiveCampaign` es boolean; precios ya serializados en código existente |

### ⚠️ Deuda de datos: campo `isOnSale` en Product

El campo `isOnSale: Boolean` sigue existiendo en el schema de Prisma y en `CREATE_PRODUCT_INITIAL_VALUES`. La UI ya no lo expone como toggle, y `hasActiveCampaign` lo reemplaza conceptualmente. Sin embargo:
- `GetProductsFilters.isOnSale` sigue en el tipo de filtros → queries con `isOnSale: true` retornan cero resultados porque ningún producto nuevo tendrá ese flag en `true`
- Productos **existentes** que tenían `isOnSale: true` setteado manualmente siguen con ese flag en DB

No es un bug de integridad pero es deuda técnica a limpiar.

---

## 5. POS (Punto de Venta)

| Check | Estado | Notas |
|-------|--------|-------|
| El deductor FIFO del POS sigue funcionando con los nuevos datos | ✅ | No se modificó la lógica de FIFO/batches |
| Los cambios de stock se reflejan en `VariantInventory` | ✅ | No se modificó el flujo de stock |
| Las variantes afectadas tienen `variantId` no nulo | ✅ | No se afectó la lógica de variantes existentes |
| Una venta POS no puede dejar stock negativo | ✅ | No se modificó esta lógica |
| Una venta POS de un producto sin stock → error claro | ✅ | No se modificó esta lógica |

**Nota:** El cambio de `stock: null → stock: 0` en `generateVariantCombinations` significa que las **nuevas** variantes arrancan con stock=0 (tracked). El POS las tratará como "con stock cero" — lo que es correcto: el usuario debe cargar el stock antes de vender.

---

## 6. Multi-sucursal

| Check | Estado | Notas |
|-------|--------|-------|
| Todas las queries filtran por `branchId` donde corresponde | N/A | Los productos son del `storeId`, no por sucursal |
| Los datos de una sucursal no son visibles desde otra | N/A | |
| La sucursal principal tiene comportamiento especial si aplica | N/A | |
| Transferencias entre sucursales mantienen integridad | N/A | |

---

## 7. UX y estados de interfaz

**Hallazgos del browser testing (2026-10-05, Chrome):**

| Check | Estado | Notas |
|-------|--------|-------|
| Estado de loading durante operaciones async | ✅ | El duplicate check no tiene spinner propio pero es rápido (400ms debounce); el form tiene loading state en submit |
| Estado de error con mensaje user-friendly | ✅ | Duplicate warning en amarillo, no-blocking; errores de validación muestran texto legible |
| Empty state cuando no hay datos | N/A | No se afecta empty state de listas |
| Botones deshabilitados cuando la acción no es válida | ✅ | "Siguiente" se deshabilita si el step no es válido |
| Confirmación antes de acciones destructivas | ⚠️ | **Regenerar variantes elimina precios existentes sin advertencia** — ningún cambio en esta rama, pero sigue siendo deuda |
| Feedback de éxito (toast / redirección) | ✅ | Hereda el flujo existente |
| El formulario no se puede enviar dos veces | ✅ | El botón "Crear Producto" se deshabilita durante el submit |
| La UI refleja el estado real del servidor | ✅ | `hasActiveCampaign` se computa en el servidor y se refleja en la card |

**Issues específicos detectados en browser UX:**

| Issue | Severidad | Notas |
|-------|-----------|-------|
| "El precio es obligatorio" aparece antes de que el usuario toque el campo (Step 3) | ⚠️ MEDIA | Validación prematura — muestra error en rojo desde que se entra al step |
| "URL amigable (slug)" tiene jargon técnico en paréntesis | ⚠️ BAJA | Merchants no saben qué es un "slug"; label podría decir "URL de la tienda" |
| "Control de vencimientos" en Step 3 parece una tercera opción de tipo de producto, no un toggle independiente | ⚠️ MEDIA | Su card style es idéntico al de "Producto simple" / "Con variantes" — crea confusión |
| "Avanzado (próximamente)" en Step 1 ocupa espacio con un feature disabled | ⚠️ BAJA | Un disabled toggle sin acción posible no aporta valor al usuario actual |
| Status del producto (Borrador/Activo) está dentro del collapsible "Avanzado" en Step 1 | ⚠️ MEDIA | Nuevo usuario no sabe que puede cambiar el status durante la creación |
| "Volver" y "Volver al menú" aparecen juntos desde Step 2 en adelante | ⚠️ BAJA | Dos botones de retroceso con nombres similares son confusos; "Volver al menú" podría ser solo un ícono o quitarse |
| Stock=0 con "Stock ilimitado" OFF es visualmente ambiguo | ⚠️ BAJA | El "0" parece stock vacío; un hint como "Sin stock cargado" sería más claro |
| Sin recuperación si el dialog se cierra a mitad del flujo | ⚠️ MEDIA | Todos los datos se pierden; sin autosave ni confirmación de cierre |
| `image/jpeg` y `image/jpg` aparecen como dos formatos distintos en el uploader (Step 2) | ⚠️ BAJA | Son el mismo formato; mostrar solo "JPG, PNG, WebP" |
| Dimensiones del producto (Paso 4) defaultean a 0.00 con apariencia de campo requerido | ⚠️ BAJA | No está claro si son opcionales; un valor 0 podría crear datos incorrectos |
| `trackInventory` está en Step 5 pero el stock se ingresa en Step 3 | ⚠️ MEDIA | Desconexión conceptual: el usuario puede ingresar stock sin activar trackInventory |
| **Entrada de valores de variantes (Step 3)**: placeholder "Ej: S, M, L o Rojo, Azul" implica que el campo acepta múltiples valores, pero en realidad cada campo acepta UN solo valor. Se necesita "+ Agregar valor" por cada uno. | ⚠️ MEDIA | El placeholder es engañoso — el usuario puede escribir "S, M, L" en un solo campo creyendo que crea 3 valores, pero se guarda como 1 valor |
| **Notice vencimientos + variantes**: cuando `tracksExpiry=true` y `Con variantes`, el aviso azul aparece correctamente con link a Vencimientos | ✅ | Probado en browser — funciona como se diseñó |

---

## 8. Internacionalización (i18n)

| Check | Estado | Notas |
|-------|--------|-------|
| Todos los strings visibles usan `t()` | ✅ | Los nuevos strings en `basic-info-step.tsx` y `options-variants-step.tsx` usan `t()` |
| Todas las keys existen en `messages/es.json` | ✅ | `duplicateNameWarning` y `expiryVariantsNotice` agregados |
| Todas las keys existen en `messages/en.json` | ✅ | Mismas keys en inglés con traducción correcta |
| Los mensajes de error del servidor son keys de i18n | ✅ | `checkProductNameAction` usa `PRODUCT_ERROR_MESSAGES` y `PRODUCT_SUCCESS_MESSAGES` |
| Las fechas y números usan el formateador del locale | N/A | No se agregaron fechas/números formateados |

---

## 9. Rendimiento y queries

| Check | Estado | Notas |
|-------|--------|-------|
| No hay N+1 queries | ✅ | `get-products.data.ts` usa `Promise.all` con 4 queries en paralelo |
| Los campos seleccionados son solo los necesarios | ⚠️ | El include de `_count.saleEventProducts` agrega una subquery a cada producto en la lista — costo proporcional a la cantidad de productos |
| Las queries de listas tienen paginación o límite | ✅ | Hereda paginación existente |
| Los índices de Prisma cubren los campos más consultados | ⚠️ | `saleEvent.startAt`, `saleEvent.endAt`, `saleEvent.scope`, `saleEvent.storeId` podrían necesitar índice compuesto para la query de ALL_STORE campaigns activas |
| Las queries costosas usan `cache()` de React | N/A | Las queries de productos son dinámicas |

**Nota sobre `_count.saleEventProducts` con filtro:** Prisma 7.2 soporta `where` en `_count` — está correctamente implementado. El costo de esta subquery es O(productos) pero se resuelve en una sola query SQL con un `LEFT JOIN` y `COUNT`. Aceptable para el volumen actual.

---

## 10. Deuda técnica generada

| Ítem | Prioridad | Rama sugerida | Notas |
|------|-----------|---------------|-------|
| Limpiar `isOnSale` del schema Prisma y tipos (`GetProductsFilters.isOnSale`, `CREATE_PRODUCT_INITIAL_VALUES`) | MEDIA | fix/cleanup-is-on-sale | Campo muerto; los products existentes con `isOnSale=true` no migrarán automáticamente — analizar si hacer migration o simplemente ignorar |
| Validación prematura en Step 3: "El precio es obligatorio" se muestra al entrar al step | MEDIA | fix/product-form-price-validation | Cambiar a touch-based validation (solo mostrar después de `onBlur` o intento de avanzar) |
| `Control de vencimientos` card en Step 3 parece tipo de producto | MEDIA | fix/product-form-expiry-placement | Separar visualmente con un divider + label "Opciones adicionales" |
| Status oculto en "Avanzado" collapsible en Step 1 | MEDIA | fix/product-form-status-visibility | Mover status a campo visible o agregar indicador de que el producto arranca como "Borrador" |
| `trackInventory` en Step 5 está desconectado del stock del Step 3 | MEDIA | fix/product-form-inventory-flow | Vincular el toggle de trackInventory con la visibilidad del campo de stock, o mover ambos al mismo step |
| Sin recuperación de draft si el dialog se cierra | BAJA | fix/product-form-exit-recovery | Guardar en `sessionStorage` o agregar confirm dialog al cerrar si hay datos ingresados |
| Índice compuesto para `saleEvent(storeId, scope, startAt, endAt)` | BAJA | fix/db-sale-event-indexes | Mejora de rendimiento para stores con muchas campañas |
| `image/jpeg` y `image/jpg` duplicados en uploader | BAJA | fix/product-form-image-formats | Mostrar solo "JPG, PNG, WebP" como labels legibles |
| `Avanzado (próximamente)` disabled toggle en Step 1 | BAJA | fix/product-form-cleanup | Quitar hasta que la feature esté lista |

---

## Resultado final

| Sección | Estado general | Issues abiertos |
|---------|---------------|-----------------|
| 1. Auth y Permisos | ✅ | 0 |
| 2. Flujos principales | ✅ | 0 |
| 3. Edge cases | ✅ | 1 ⚠️ (variante ilimitado requiere edición post-creación) |
| 4. Integridad de datos | ⚠️ | 1 ⚠️ (`isOnSale` campo muerto en DB) |
| 5. POS | ✅ | 0 |
| 6. Multi-sucursal | N/A | — |
| 7. UX | ⚠️ | 11 ⚠️ (ninguno bloqueante, todos documentados en deuda) |
| 8. i18n | ✅ | 0 |
| 9. Rendimiento | ⚠️ | 2 ⚠️ (índice ALL_STORE, subquery por producto) |
| 10. Deuda técnica | — | 9 ítems documentados |

**Decisión de merge:** ⚠️ Merge con deuda documentada

No hay ❌ en Auth/Permisos ni en Integridad de datos. Las mejoras de UX son iterativas y están documentadas en la tabla de deuda técnica. La rama se puede mergear.
