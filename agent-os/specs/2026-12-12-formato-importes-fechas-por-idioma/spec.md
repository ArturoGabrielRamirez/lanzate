# Spec: Formato de importes y fechas según el idioma (borrador mínimo)

Fecha: 2026-12-12. **Estado: borrador mínimo, sin planificar ni implementar.** Solo deja anotado el pendiente para trabajarlo más adelante, en una rama propia y no en `feature/offline-compliance`. Origen: fila 26 de `agent-os/branch-plan.md` (hallazgo de la prueba manual de offline, paso 31 de `agent-os/specs/2026-12-05-offline-pwa-compliance/reviews/manual-qa-checklist.md`).

---

## 1. El problema

En inglés (`/en/...`) la app muestra importes y fechas con el formato argentino:

- `$ 900,00` en vez de `$900.00` (coma decimal, espacio tras el símbolo).
- `11/12 16:25` (día/mes) en vez de `12/11 4:25 PM`.

Los textos sí están traducidos; falla solo el formato de números y fechas. Pasa en todo el producto, no solo en el panel offline: por ejemplo el botón «Cobrar» del POS en `/en` dice «Cobrar $ 900,00».

## 2. Por qué pasa

- `features/global/utils/format-currency.ts` (`formatCurrency`, `formatNumber`) usa `es-AR` por defecto y la mayoría de los llamadores no pasan el idioma.
- Hay unos 60 archivos de `features/` y `lib/` (sin contar tests) con `es-AR` escrito a mano. Algunos ya eligen según el idioma (`locale === 'es' ? 'es-AR' : 'en-US'`, por ejemplo `features/billing/components/payment-card-row.tsx`, `subscription-status-card.tsx`) y otros no (`plan-card.tsx`, `claimable-order-card.tsx`, la lista de la cola offline `features/sales/components/pos-offline-queue-list.tsx`, el panel `features/offline/components/offline-status-panel.tsx`).
- Los PDFs y los textos que arma el servidor (`features/billing/utils/invoice-pdf-template.ts`, mails) usan `es-AR` a propósito: no deben cambiar con el idioma de la pantalla sin una decisión aparte.

## 3. Por qué no se hizo en la rama de offline

Arreglar solo el panel offline lo dejaría inconsistente con el resto de la app en el mismo idioma. Es un cambio transversal con riesgo de regresión en facturación y PDFs, y hoy el producto opera en Argentina, en pesos. Decisión del usuario (2026-12-12): **anotarlo como pendiente de otro spec**.

## 4. Decisiones que faltan (antes de planificar)

1. **¿Se hace?** Depende de cuándo haya usuarios que usen la interfaz en inglés. Mientras no los haya, el costo supera el beneficio.
2. **Qué formato lleva `en`:** `en-US` para importes y fechas, con la moneda de la tienda (ARS, USD…).
3. **Qué no cambia aunque cambie el idioma:** facturas y PDFs, mails, exportaciones (CSV), registros de auditoría. Decidir uno por uno.
4. **Zona horaria** de las fechas (hoy se muestran con la zona del navegador o fija según el lugar; revisar al planificar).

## 5. Lineamiento para cuando se haga

- Un único formateador central (importes, números, fechas y horas) que reciba el idioma de la persona; `formatCurrency` sin idioma deja de existir o pasa a ser interno.
- Un hook para componentes de cliente (`useLocale` de `next-intl`) y una función con el idioma explícito para el servidor.
- Hacerlo por áreas (POS y offline primero, luego órdenes, productos, billing) con una lista de archivos verificada con `grep` de `es-AR`, `toLocaleString`, `toLocaleDateString` y `Intl.` antes de empezar.
- Tests por formateador (es y en) y revisión visual de `/en` en el POS, el panel offline, órdenes y billing.

## 6. Fuera de alcance de este borrador

Estimación, etapas, `tasks.md` y entrevista de requisitos: se hacen cuando se decida el punto 4.1.
