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
| Employee (sin permiso crear productos) | No accede al formulario de creación — gate upstream |
| Usuario anónimo | Sin acceso |

### Entidades principales

Ninguna — esta feature no toca la DB. Es puro enriquecimiento de formulario: llama APIs externas y pre-llena campos en cliente antes del submit.

---

## 0. Resumen ejecutivo

El barcode lookup está completo y funcionando. Al escanear o tipear un código de barras en Step 1 del formulario de creación, se consulta una cadena de APIs gratuitas (Open Facts unificado → UPCitemdb → ez-catalog) y se pre-llenan nombre, marca, descripción, imagen, código de barras (Step 3), ogImageUrl y seoTitle. La feature reduce significativamente la fricción de carga de productos de marcas conocidas.

No hay writes a DB, no hay cambios de permisos y no toca POS ni multi-sucursal. El único riesgo menor es que `lookupBarcodeAction` no tiene `requireAuth`, lo cual es aceptable por ahora (no accede a datos de tenants) pero genera inconsistencia con el resto del codebase. La cobertura de productos argentinos locales (marcas chicas) es limitada por los datos disponibles en APIs gratuitas — se resuelve en la siguiente rama (`feature/barcode-cache`).

---

## 1. Doc vs Spec

No existe spec formal en `agent-os/specs/` para esta feature — fue diseñada iterativamente en conversación. Los requisitos implícitos acordados fueron:

| Requisito acordado | Estado | Notas |
|--------------------|--------|-------|
| Scan o tipeo de código de barras en Step 1 | ✅ | Input nativo con `onKeyDown` Enter + `BarcodeScannerButton` |
| Pre-llenar nombre, marca, descripción | ✅ | Vía `setValue` de RHF |
| Pre-llenar imagen como preview en Step 2 sin subir a Supabase | ✅ | `MediaItem` con `status: 'uploaded'` y URL externa |
| Pre-llenar código de barras en Step 3 | ✅ | Via `lookupBarcode` en contexto compartido, `useEffect` on mount |
| Cadena de fallback: Open Food Facts → UPCitemdb → ez-catalog | ✅ | Unificada: Open Facts v3 (`product_type=all`) → UPCitemdb → ez-catalog |
| Cobertura argentina (prefijo 779) | ⚠️ | ez-catalog primero para 779, pero sin key no aporta. Open Facts cubre alimentos; productos locales no-alimenticios tienen baja cobertura. Resuelto en barcode-cache. |
| No pisar datos ya ingresados manualmente | ✅ | Guards en imagen, ogImageUrl, seoTitle y barcode Step 3 |
| Concatenar quantity al nombre cuando viene | ✅ | "Coca" + "3 l" → "Coca 3 l" |
| Pre-llenar ogImageUrl y seoTitle en Avanzado | ✅ | Solo si los campos están vacíos |

**Gaps detectados:** ninguno respecto a lo acordado. La limitación de cobertura argentina es una restricción de datos, no un gap de implementación.

---

## 2. Auth y Permisos

| Check | Estado | Notas |
|-------|--------|-------|
| Todas las server actions tienen `requireAuth` | ⚠️ | `lookupBarcodeAction` no tiene `requireAuth` — decisión deliberada: enriquecimiento sin acceso a DB. Riesgo: puede usarse como proxy de APIs externas sin autenticar. |
| Todas las actions con scope de tienda tienen `requireStoreAccessForAction` | N/A | No accede a datos de tienda |
| Las pages/layouts tienen `requireStoreAccess` o equivalente | N/A | No agrega páginas |
| Los permisos granulares (`can_manage_*`) están correctamente aplicados | N/A | El gate de crear productos existe upstream; la feature vive dentro del form |
| El nav filtra tabs/links según permisos | N/A | Sin cambios de navegación |
| Un employee sin permiso no puede acceder por URL | N/A | Sin páginas nuevas |
| Las actions validan server-side | ✅ | Barcode normalizado en service antes de usarse |
| Tiendas con `deletedAt` bloqueadas | N/A | No accede a datos de tienda |

### Jerarquía de roles
N/A — no hay operaciones sobre usuarios o roles.

---

## 3. Flujos principales (Happy Path)

| Flujo | Estado | Notas |
|-------|--------|-------|
| Tipear código → Enter → form pre-llenado | ✅ | Probado: Coca-Cola, Magistral |
| Escanear código con cámara → form pre-llenado | ✅ | `BarcodeScannerButton` llama `handleBarcodeLookup` directamente |
| API devuelve imagen → aparece en Step 2 como preview | ✅ | `MediaItem` con `status: 'uploaded'`, sin subir a Supabase |
| Código pre-llenado en barcode Step 3 | ✅ | `lookupBarcode` en contexto, leído on mount |
| Datos ya ingresados → lookup no los pisa | ✅ | Guards en todos los campos secundarios |
| Escanear múltiples veces | ✅ | Cada scan actualiza; los guards de ogImageUrl/seoTitle solo aplican si están vacíos |
| API no encuentra nada → toast informativo, campos intactos | ✅ | `barcodeLookupNoMatch` |

---

## 4. Estados límite y edge cases

| Caso | Estado | Notas |
|------|--------|-------|
| API externa 4xx/5xx | ✅ | `try/catch` retorna `null`; cadena cae al siguiente |
| Red caída / timeout | ✅ | Capturado en catch → toast `barcodeLookupNoMatch` |
| Barcode vacío o solo espacios | ✅ | `if (!trimmed) return` en cliente y en service |
| Lookup en curso → segundo scan | ✅ | `isLookingUp` deshabilita input y botón |
| Step 2 ya tiene imágenes → lookup no agrega más | ✅ | `values.media.images.length === 0` |
| `ogImageUrl`/`seoTitle` ya completados | ✅ | `!methods.getValues(field)` antes de `setValue` |
| Barcode Step 3 ya completado | ✅ | `simpleVariantMethods.getValues('barcode')` guard on mount |
| Open Facts `result.id !== 'product_found'` | ✅ | Guard explícito, retorna `null` |
| Nombre muy corto (ej: "Coca") | ⚠️ | Calidad variable de datos comunitarios. No es un bug — documentado para expectativas de UX |
| Producto con múltiples marcas en `brands` | ✅ | Solo se toma `brands.split(',')[0]` — la marca principal |

---

## 5. Lógica de negocio y coherencia

| Check | Estado | Notas |
|-------|--------|-------|
| El flujo tiene sentido para el caso de uso principal | ✅ | Escanear → pre-llenar → revisar → guardar es el flujo estándar en POS modernos |
| Los estados posibles cubren todos los escenarios reales | ✅ | Hit / No hit / Error de red — los tres cubiertos |
| Las reglas de negocio están en el service | ✅ | Toda la lógica de fallback y normalización en `lookup-barcode.service.ts` |
| Consistente con estándares de la industria | ✅ | El patrón "scan → pre-fill → editar → guardar" es el estándar en apps de inventario |
| No genera fricción innecesaria | ✅ | El campo de lookup es opcional y está arriba del form principal; no bloquea el flujo manual |
| Mensajes de error orientan al usuario | ✅ | "No encontramos datos para ese código. Completá los campos manualmente." |

**Inconsistencias o mejoras detectadas:**
- La sección "Avanzado" donde queda `ogImageUrl` y `seoTitle` está colapsada por defecto. El usuario no ve que se pre-llenaron esos campos a menos que la abra. No es un bug funcional pero reduce la visibilidad del valor generado. Mejora futura: abrir Avanzado automáticamente cuando el lookup pre-llena campos ahí, o mostrar un indicador.

---

## 6. Integridad de datos

N/A — esta feature no realiza ningún write a la base de datos. El lookup es puro read de APIs externas que enriquece el estado del formulario en memoria; los datos se persisten solo cuando el usuario completa y envía el form (flujo existente).

---

## 7. POS (Punto de Venta)

N/A — no toca stock, precios, variantes ni inventario.

---

## 8. Multi-sucursal

N/A — no hay scope de tienda ni de sucursal.

---

## 9. UX y estados de interfaz

| Check | Estado | Notas |
|-------|--------|-------|
| Estado de loading durante operaciones async | ✅ | `isLookingUp` → spinner en input, botón deshabilitado |
| Estado de error con mensaje user-friendly | ✅ | Toast info `barcodeLookupNoMatch` |
| Empty state cuando no hay datos | ✅ | Toast orienta al usuario a completar manualmente |
| Botones deshabilitados cuando la acción no es válida | ✅ | Scan button y input deshabilitados durante lookup |
| Confirmación antes de acciones destructivas | N/A | No hay acciones destructivas |
| Feedback de éxito | ✅ | Toast success `barcodeLookupFound` |
| El formulario no se puede enviar dos veces | ✅ | `isLookingUp` previene doble-submit del lookup |
| La UI refleja el estado real | ✅ | Campos actualizados inmediatamente tras el hit |
| Campos pre-llenados en sección colapsada sin indicador | ⚠️ | `ogImageUrl` y `seoTitle` quedan en "Avanzado" (colapsado). Ver sección 5. |

---

## 10. Internacionalización (i18n)

| Check | Estado | Notas |
|-------|--------|-------|
| Todos los strings visibles usan `t()` | ✅ | |
| Todas las keys existen en `messages/es.json` | ✅ | `barcodeLookupPlaceholder`, `barcodeLookupScanTooltip`, `barcodeLookupFound`, `barcodeLookupNoMatch`, `fillRequired` |
| Todas las keys existen en `messages/en.json` | ✅ | Verificado — todas presentes |
| Los mensajes de error del servidor son keys de i18n | N/A | La action no retorna mensajes user-facing; el cliente maneja con toast |
| Las fechas y números usan el formateador del locale | N/A | No hay fechas ni números formateados |

---

## 11. Rendimiento y queries

| Check | Estado | Notas |
|-------|--------|-------|
| No hay N+1 queries | N/A | No hay queries a DB |
| Los campos seleccionados en Prisma son solo los necesarios | N/A | |
| Las queries de listas tienen paginación o límite | N/A | |
| Los índices de Prisma cubren los campos más consultados | N/A | |
| Las queries costosas usan `cache()` | ✅ | Todas las llamadas a APIs externas usan `next: { revalidate: 86400 }` — 24h de cache |
| Fallback chain secuencial sin timeout explícito | ⚠️ | Si Open Facts cuelga, bloquea antes de intentar UPCitemdb. Mitigado por cache: una vez cacheado no vuelve a llamar. Mejora futura: `Promise.race()` con timeout de ~3s. |

---

## 12. Deuda técnica generada

| Ítem | Prioridad | Rama sugerida | Fix sugerido |
|------|-----------|---------------|--------------|
| `lookupBarcodeAction` sin `requireAuth` | BAJA | Cualquier rama futura que toque actions | Agregar `const { userId } = await requireAuth()` al inicio de la action. Sin lógica adicional. |
| Productos locales argentinos sin cobertura | MEDIA | `feature/barcode-cache` | Tabla `BarcodeCache` en Prisma. Guardar hits de API; consultar cache antes de llamar APIs. Ver detalle en branch-plan. |
| Fallback chain secuencial | BAJA | `feature/barcode-cache` | Envolver con `Promise.race()` con timeout de 3s por llamada. Mitigado por `revalidate: 86400`. |
| Campos en "Avanzado" pre-llenados sin indicador visual | BAJA | `feature/product-form-ux-v2` | Abrir el Collapsible automáticamente (`setAdvancedOpen(true)`) cuando el lookup pre-llena `ogImageUrl` o `seoTitle`. |

---

## Resultado final

| Sección | Estado general | Issues abiertos |
|---------|---------------|-----------------|
| 0. Resumen ejecutivo | ✅ | Feature completa y funcional |
| 1. Doc vs Spec | ✅ | Sin spec formal; todo lo acordado implementado |
| 2. Auth y Permisos | ⚠️ | `lookupBarcodeAction` sin `requireAuth` — riesgo bajo |
| 3. Flujos principales | ✅ | — |
| 4. Edge cases | ✅ | Calidad de datos API es informacional |
| 5. Lógica de negocio | ✅ | Un ⚠️ menor: Avanzado colapsado sin indicador |
| 6. Integridad de datos | N/A | No hay writes a DB |
| 7. POS | N/A | No toca inventario |
| 8. Multi-sucursal | N/A | No hay scope de tienda |
| 9. UX | ⚠️ | Campos pre-llenados en sección colapsada |
| 10. i18n | ✅ | — |
| 11. Rendimiento | ⚠️ | Fallback secuencial — mitigado por cache 24h |
| 12. Deuda técnica | ⚠️ | 4 ítems documentados, todos BAJA/MEDIA |

**Decisión de merge:** ⚠️ Merge con deuda documentada — ningún ❌ bloqueante. Los ⚠️ son mejoras incrementales ya anotadas en branch-plan.
