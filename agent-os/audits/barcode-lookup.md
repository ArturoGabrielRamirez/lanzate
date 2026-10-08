# Feature Audit — Barcode Lookup

| Campo | Valor |
|-------|-------|
| Feature | Barcode Lookup — pre-fill form from barcode scan |
| Rama | `feature/barcode-lookup` |
| Versión | v0.75.0 |
| Fecha de audit | 2026-10-08 |
| Auditado por | Claude Sonnet 4.6 |
| Reviewer | ArturoGabrielRamirez |

### Actores del sistema

| Actor | Acceso esperado |
|-------|----------------|
| Owner | Puede usar el lookup al crear productos |
| Manager | Puede usar el lookup al crear productos |
| Employee (con permiso crear productos) | Puede usar el lookup |
| Employee (sin permiso) | No accede al formulario de creación |
| Usuario anónimo | Sin acceso |

### Entidades principales

Ninguna — esta feature no toca la DB. Es puro enriquecimiento de formulario: llama APIs externas y pre-llena campos en cliente antes del submit.

---

## 1. Auth y Permisos

| Check | Estado | Notas |
|-------|--------|-------|
| Todas las server actions tienen `requireAuth` | ⚠️ | `lookupBarcodeAction` no tiene `requireAuth` — decisión deliberada: es enriquecimiento sin acceso a DB. Sin key no hay riesgo; la acción no lee ni escribe nada del tenant. |
| Todas las actions con scope de tienda tienen `requireStoreAccessForAction` | N/A | No hay scope de tienda — la acción no accede a datos del tenant |
| Las pages/layouts tienen `requireStoreAccess` o equivalente | N/A | No agrega páginas nuevas |
| Los permisos granulares (`can_manage_*`) están correctamente aplicados | N/A | El gate de crear productos ya existe upstream; la feature vive dentro del form |
| El nav (TopNav / SideNav) filtra tabs/links según permisos | N/A | Sin cambios de navegación |
| Un employee sin el permiso correcto no puede acceder directamente por URL | N/A | Sin páginas nuevas |
| Las actions no asumen que el frontend validó — validan server-side también | ✅ | El barcode se normaliza en el service (`trim().replace(/\s/g, '')`) antes de usarlo |
| Tiendas con `deletedAt` o `isEnabled = false` están bloqueadas | N/A | No accede a datos de tienda |

### Jerarquía de roles
| Check | Estado | Notas |
|-------|--------|-------|
| Un employee no puede modificar a un Manager (si aplica) | N/A | |
| Un employee no puede modificarse a sí mismo | N/A | |
| Owner nunca puede ser bloqueado por sus propias reglas | N/A | |

**Nota sobre el ⚠️:** `lookupBarcodeAction` sin `requireAuth` expone el endpoint a cualquier llamada. El riesgo es bajo (no hay datos sensibles, solo GET a APIs externas), pero en una iteración futura conviene agregar `requireAuth` por consistencia y para evitar abuso como proxy de APIs.

---

## 2. Flujos principales (Happy Path)

| Flujo | Estado | Notas |
|-------|--------|-------|
| Escanear código → API devuelve datos → form pre-llenado | ✅ | Probado en browser: Coca-Cola, Magistral |
| Escanear código → API no encuentra nada → toast informativo | ✅ | Toast `barcodeLookupNoMatch`, campos intactos |
| Lookup encuentra imagen → aparece en Step 2 como preview | ✅ | `MediaItem` con `status: 'uploaded'` y URL externa |
| Barcode escaneado → pre-llenado en campo barcode Step 3 | ✅ | `lookupBarcode` en contexto, leído con `useEffect` on mount |
| seoTitle y ogImageUrl pre-llenados si campos vacíos | ✅ | Solo si los campos están vacíos (respeta edición manual) |
| Edición manual posterior a lookup | ✅ | Todos los campos son editables post-fill |
| Creación — no creación | N/A | Esta feature no crea ni guarda nada, solo enriquece el form |

---

## 3. Estados límite y edge cases

| Caso | Estado | Notas |
|------|--------|-------|
| API externa devuelve 4xx/5xx | ✅ | Cada función de lookup retorna `null` en catch; la cadena cae al siguiente |
| API externa timeout / red caída | ✅ | `try/catch` captura errores de fetch; muestra `barcodeLookupNoMatch` |
| Barcode vacío o solo espacios | ✅ | `if (!trimmed) return` antes de llamar la action; service normaliza también |
| Lookup mientras otro lookup está en curso | ✅ | `isLookingUp` deshabilita el input y el botón durante la llamada |
| Usuario ya tiene imágenes en Step 2 → lookup no las pisa | ✅ | `values.media.images.length === 0` guard |
| `ogImageUrl` y `seoTitle` ya completados → lookup no los pisa | ✅ | `!methods.getValues("ogImageUrl")` y `!methods.getValues("seoTitle")` guards |
| Barcode pre-fill en Step 3 cuando el campo ya tiene valor | ✅ | `if (!code \|\| simpleVariantMethods.getValues('barcode')) return` |
| Open Facts v3 retorna `result.id !== 'product_found'` | ✅ | Guard explícito, retorna `null` |
| Nombre de API devuelve solo marca sin nombre real | ⚠️ | Calidad de datos variable en Open Facts (community-sourced). Documentado — no es bug del código |

---

## 4. Integridad de datos

| Check | Estado | Notas |
|-------|--------|-------|
| Operaciones con múltiples writes usan transacción Prisma | N/A | No hay writes a DB en esta feature |
| Los sync entre tablas relacionadas son parte de la misma transacción | N/A | |
| Las migraciones son idempotentes | N/A | No hay migraciones |
| Las migraciones no borran datos sin un plan de rollback | N/A | |
| Foreign keys con `onDelete` definido apropiadamente | N/A | |
| No hay rutas de código que puedan crear registros huérfanos | N/A | |
| Los campos `Decimal` de Prisma se serializan correctamente | N/A | |

---

## 5. POS (Punto de Venta)

| Check | Estado | Notas |
|-------|--------|-------|
| El deductor FIFO del POS sigue funcionando | N/A | No toca stock ni inventario |
| Los cambios de stock se reflejan en `VariantInventory` | N/A | |
| Las variantes afectadas tienen `variantId` no nulo | N/A | |
| Una venta POS no puede dejar stock negativo | N/A | |
| Una venta POS de un producto sin stock → error claro | N/A | |

---

## 6. Multi-sucursal

| Check | Estado | Notas |
|-------|--------|-------|
| Todas las queries filtran por `branchId` donde corresponde | N/A | No hay queries a DB |
| Los datos de una sucursal no son visibles desde otra | N/A | |
| La sucursal principal (main) tiene comportamiento especial si aplica | N/A | |
| Transferencias entre sucursales mantienen integridad | N/A | |

---

## 7. UX y estados de interfaz

| Check | Estado | Notas |
|-------|--------|-------|
| Estado de loading durante operaciones async | ✅ | `isLookingUp` → spinner en input, botón de scan deshabilitado |
| Estado de error con mensaje user-friendly | ✅ | Toast info `barcodeLookupNoMatch` |
| Empty state cuando no hay datos | ✅ | Toast info explica que debe completar manualmente |
| Botones deshabilitados cuando la acción no es válida | ✅ | Scan button y input deshabilitados durante lookup |
| Confirmación antes de acciones destructivas | N/A | No hay acciones destructivas |
| Feedback de éxito | ✅ | Toast success `barcodeLookupFound` |
| El formulario no se puede enviar dos veces | ✅ | `isLookingUp` previene doble-submit del lookup; el form principal tiene su propio gate |
| La UI refleja el estado real del servidor | ✅ | Los campos se actualizan inmediatamente con los datos devueltos |

---

## 8. Internacionalización (i18n)

| Check | Estado | Notas |
|-------|--------|-------|
| Todos los strings visibles usan `t()` | ✅ | Todos los textos del lookup usan `t()` |
| Todas las keys existen en `messages/es.json` | ✅ | `barcodeLookupPlaceholder`, `barcodeLookupScanTooltip`, `barcodeLookupFound`, `barcodeLookupNoMatch`, `fillRequired` |
| Todas las keys existen en `messages/en.json` | ✅ | Verificado — todas las keys presentes |
| Los mensajes de error del servidor son keys de i18n | N/A | La action no retorna mensajes de error user-facing; los maneja el cliente con toast |
| Las fechas y números usan el formateador del locale | N/A | No hay fechas ni números formateados |

---

## 9. Rendimiento y queries

| Check | Estado | Notas |
|-------|--------|-------|
| No hay N+1 queries | N/A | No hay queries a DB |
| Los campos seleccionados en Prisma son solo los necesarios | N/A | |
| Las queries de listas tienen paginación o límite | N/A | |
| Los índices de Prisma cubren los campos más consultados | N/A | |
| Las queries costosas usan `cache()` donde tiene sentido | ✅ | Todas las llamadas a APIs externas usan `next: { revalidate: 86400 }` — 24h de cache en Next.js |
| Llamadas externas en serie, no en paralelo | ⚠️ | El fallback chain es secuencial: si Open Facts falla tarda ~timeout antes de intentar UPCitemdb. En la práctica el revalidate de 24h hace que esto sea raro. Mejora futura: `Promise.any()` con timeout. |

---

## 10. Deuda técnica generada

| Ítem | Prioridad | Rama sugerida | Notas |
|------|-----------|---------------|-------|
| `lookupBarcodeAction` sin `requireAuth` | BAJA | Cualquier rama futura que toque actions | Riesgo bajo (no accede a DB), pero inconsistente con el resto de actions. Agregar `requireAuth` simple. |
| Datos manuales no alimentan cache de barcodes | MEDIA | `feature/barcode-cache` | Los productos que no encuentra ninguna API quedan sin datos. La siguiente rama construye `BarcodeCache` en Prisma para acumular datos de la comunidad de comercios. |
| Fallback chain secuencial sin timeout | BAJA | `feature/barcode-cache` | Si Open Facts tarda, bloquea el resto de la cadena. Mitigado por `revalidate: 86400`. Mejora: `Promise.race()` con timeout explícito. |
| Calidad de nombres en Open Facts | INFO | N/A | Depende de datos comunitarios. No hay código que arreglar — documentado para expectativas de UX. |

---

## Resultado final

| Sección | Estado general | Issues abiertos |
|---------|---------------|-----------------|
| 1. Auth y Permisos | ⚠️ | `lookupBarcodeAction` sin `requireAuth` — riesgo bajo, deuda documentada |
| 2. Flujos principales | ✅ | — |
| 3. Edge cases | ✅ | Calidad de datos de API es informacional, no un bug |
| 4. Integridad de datos | N/A | No hay writes a DB |
| 5. POS | N/A | No toca stock ni inventario |
| 6. Multi-sucursal | N/A | No hay scope de tienda |
| 7. UX | ✅ | — |
| 8. i18n | ✅ | — |
| 9. Rendimiento | ⚠️ | Fallback secuencial — mitigado por cache de 24h |
| 10. Deuda técnica | ⚠️ | 2 ítems documentados en branch-plan |

**Decisión de merge:** ⚠️ Merge con deuda documentada — los ⚠️ son mejoras menores, ninguno bloquea. La siguiente rama (`feature/barcode-cache`) cierra la deuda más importante.
