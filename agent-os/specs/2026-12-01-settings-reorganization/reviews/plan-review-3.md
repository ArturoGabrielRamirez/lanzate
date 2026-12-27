# Revisión del plan, vuelta 3: reorganizar la configuración de la tienda

Revisado: `spec.md` y `tasks.md` (con «Cambios por revisión 2») contra `planning/requirements.md`, `reviews/plan-review-2.md` y el código de la rama `perf/pos-new-sale-fast-load`.

## 1. Resultado

**CON OBSERVACIONES.** Los 7 hallazgos de la vuelta 2 están resueltos. No hay bloqueantes ni importantes. Quedan 5 menores, uno de ellos dentro de D16 (la `ref` escrita en el render no pasa `bun lint`).

## 2. Verificación de los 7 hallazgos de la vuelta 2

| # | Hallazgo anterior | Estado | Verificación |
|---|---|---|---|
| 1 | Otros escritores de las filas de pago (rechazo + remonte, "Un solo método") | Resuelto en el diseño. Ver observaciones 1, 2 y 4 | D16: `paymentsRef` y continuación con filas vigentes. Releí `pos-checkout-form-content.tsx:405-419`. La continuación hace `await pricing.refresh()` y después lee `values.payments`, que es el valor capturado al confirmar: el diagnóstico es correcto. Con filas vigentes, en cualquier orden entre hook y continuación el resultado es 330: si el hook ya pasó a 330, no coincide con el total viejo; si no corrió, 300 tampoco coincide. En `PAID` queda igual que hoy. `payment-item.tsx` sin cambios y (b) documentado. D17 recoge la decisión del usuario |
| 2 | Recargo en la fila de apertura | Resuelto | Regla de comparación en 4.4: tolerancia de 0,005 con y sin recargo. Tests en las secciones 9 y 3.x. Coincide con `pos-page-content.tsx:276` (plano) y `checkout-single-step.tsx:328-333` (con recargo) |
| 3 | Lista de ayuda de atajos sin reordenar | Resuelto | N9 y N10 y la tarea 6b.6 reordenan a `G, V, L, C, E, O, Q, Z`. Orden actual verificado (`keyboard-shortcuts.ts:638-685`: G, C, K, O, Q, V, L, Z). Se borra `shortcuts.store.settingsMpAccount` (única referencia en código: `:652`) |
| 4 | Tipo que devuelve `getStoreGeneralSettingsData` | Resuelto | 4.3 y 7.5: tipo `StoreGeneralSettingsData`; el fetcher pasa a cada componente solo lo suyo; hay test |
| 5 | Encabezado de `tasks.md` | Resuelto | Línea 7: la etapa 7 va después de la 2 |
| 6 | Pausa soltada desde una pestaña vieja | Resuelto | Anotado en 4.2 y en "Pendiente anotado" |
| 7 | Textos muertos y simplicidad | Resuelto | `store.disabledScreen` y `store-disabled-screen.tsx` anotados en 9.2, 9.3 y "Pendiente"; la simplicidad la decidió el usuario (D17) |

## 3. Tabla de cobertura

Sin cambios respecto de la vuelta 2: los 13 requisitos y las 3 decisiones de producto siguen cubiertos (requisito → sección del spec → etapa):

| # | Requisito | Spec | Etapa |
|---|---|---|---|
| 1 | Código muerto | 2.5, 5 | 1 |
| 2 | Conservar `isEnabled` y renombrarlo | 2.2, 4.1, 6.2, D1, D2 | 2 |
| 3 | Seña por defecto | 2.4, 4.4, D4-D6, D14, D16, D17 | 3 |
| 4 | `NavBtn.group` | 6.1, D3 | 4 |
| 5 | Orden, nombres y atajos | 2.1, 6.1, D7 | 6b |
| 6 | Página `shipping` | 2.3, 6.2 | 6a |
| 7 | MP en Cobros | 2.3, 6.2, D8 | 5 |
| 8 | Redirección de `/settings` | 2.3 | 6a |
| 9 | Nombre y descripción | 4.3, D12, D13 | 7 |
| 10 | Textos a mano | 2.5, D11 | 8 |
| 11 | Enlaces | 2.3 | 5, 6b |
| 12 | Tests | 9 | 2 a 8 |
| 13 | Documentación | 5 | 9 |

No hay contradicciones con decisiones del usuario. La inversión de polaridad (D1) la había dejado abierta el requisito.

## 4. Hallazgos

### 1. menor: `paymentsRef.current = values.payments` en el render no pasa `bun lint`

- spec 4.4 (a) y tabla de la sección 5 (etapa 3); tasks 3.4c ("se actualiza en cada render"); `eslint.config.mjs:78`.
- La regla `react-hooks/refs` está activa: el proyecto solo apaga `react-hooks/set-state-in-effect`, y hay un `eslint-disable react-hooks/refs` en `features/global/components/media/editor/canvas-editor-view.tsx:3`. Escribir una `ref` durante el render la dispara. Las demás `refs` de `features/sales` se escriben en efectos o en manejadores (por ejemplo `pos-branch-selector.tsx:63-65`).
- El diseño no cambia. La continuación corre después de una llamada de red, así que cualquier efecto ya se ejecutó.
- Propone: en 3.4c y en 4.4, "una `ref` que se actualiza en un `useEffect` (o `useLayoutEffect`) sin lista de dependencias, o con `[values.payments]`", y sacar la frase "en cada render". No usar `eslint-disable`.

### 2. menor: la afirmación "si el hook corre antes que el `.then`, el `.then` escribe el mismo monto" no vale con recargo, y el hook puede quedar con una propuesta vieja

- spec 4.4 caso A, punto (3); `pos-page-content.tsx:285-287`; tasks 3.1 y 3.4b.
- El `.then` de `handleCheckout` escribe con las filas **capturadas** (`payments`) y con monto plano, no con las vigentes. Es la misma clase de problema que D16 corrige en el otro archivo.
- Si el método tiene recargo, en el orden "hook primero" el hook escribe `330 + recargo` y el `.then` lo pisa con `330` plano, porque la fila capturada sigue valiendo la seña vieja.
- En el orden más probable (el `.then` corre antes del renderizado, y el total y la fila cambian en el mismo lote), el hook ve la fila ya en la seña nueva pero distinta de su última propuesta (300). Las reglas de la sección 4.4 la tratan como "editada a mano" y la dejan. Resultado: `lastProposal` queda en 300 y un segundo cambio de total no se re-propone.
- No rompe el cobro: el monto es válido y el hook reconoce 330 plano por la tolerancia sin recargo.
- Propone, en la tarea 3.1:
  - en corridas que no son la primera, si la fila ya es igual a `depositAmount(total, %)` (con tolerancia, con o sin recargo), el hook la **adopta** como última propuesta y no escribe;
  - corregir la frase del spec: "los dos caminos convergen en la seña del total nuevo, con o sin recargo; si es plana, el hook la adopta";
  - un test del caso (fila 330 plana, total 1100, última propuesta 300: no escribe y la propuesta pasa a 330).

### 3. menor: la tarea 6b.7 quedó pegada al final de la 6b.6

- tasks línea 220: "...el texto de `E` lo da `shortcuts.store.settingsShipping`.- [ ] 6b.7 `.../settings/payments/page.tsx`: sacar envío...".
- Se ve como una sola viñeta y la 6b.7 (sacar envío y mínimos de Cobros) se puede pasar por alto. Es la tarea que hace falta para el criterio "Cobros ya no tiene envío ni mínimos".
- Propone: separar en dos líneas.

### 4. menor: falta anotar un escritor más de `values.payments`

- `pos-checkout-form-content.tsx:146-189` (efecto que carga métodos y ajustes); spec 4.4 "Otros escritores".
- Al terminar la carga hace `setValues({ payments: values.payments.map(...) })` con las filas del render en que arrancó el efecto, y solo si alguna fila usa un método que ya no se ofrece. Se vuelve a ejecutar con `methodsReloadKey`, que sube con los errores `PAYMENT_METHOD_NOT_ENABLED`, `PAY_LATER_NOT_ENABLED`, `RESERVATION_DEPOSIT_REQUIRED` y `SURCHARGE_CHANGED` (`resolve-pos-order-error.ts:7-15`).
- Conserva el monto de cada fila, así que solo puede pisar una seña que el hook haya escrito mientras la carga estaba en vuelo. Riesgo bajo.
- El plan de carga rápida del POS (etapa 8b) reescribe ese mismo efecto.
- Propone: sumarlo a 4.4 como (c) con "no se arregla acá; al usar `paymentsRef` en el reescrito del otro plan queda cubierto" y verificar al empezar la etapa 3 lo que haga ese plan. Ese plan sí toca `pos-checkout-form-content.tsx` (tasks `:306` y `:347`): la precondición "verificar si toca el archivo" que escribe la sección 11 ya se puede cerrar, y el orden de merge tiene que quedar fijado.

### 5. menor: el test de coincidencia de atajos tiene que filtrar `Ctrl+S`

- tasks 6b (test de coincidencia) y spec 6.1; `keyboard-shortcuts.ts:686-691`.
- La lista de ayuda con `conditionText: 'conditions.tabSettings'` incluye también `Ctrl+S` y `settingsSave`, y no solo las letras. Un test que compare todas las entradas contra `['G','V','L','C','E','O','Q','Z']` falla.
- Propone: decir en el test que compara solo las entradas de una letra (`/^[A-Z]$/`).

## 5. Revisado sin hallazgos

- Zonas ajenas: la sección 11 coincide con las tablas de la sección 5 etapa por etapa, con `pos-checkout-form-content.tsx` ya agregado a la zona de Horacio.
- Etapa 3, número de archivos: cuatro existentes más dos nuevos, bien por debajo del límite.
- Sin cambios de esquema ni de migraciones; ninguna tarea toca caminos de pago, reembolsos ni órdenes del servidor.
- Los números de línea citados para `pos-checkout-form-content.tsx` (`:405-419`, `:521-547`, `:493-495`), `pos-page-content.tsx:272-287`, `resolve-pos-order-error.ts:52-63` y `checkout-single-step.tsx:328-333` coinciden con el código.

## 6. Preguntas para el usuario

Ninguna.

## 7. Archivos tocados

- `C:\dev\lanzate\agent-os\specs\2026-12-01-settings-reorganization\reviews\plan-review-3.md` (nuevo, este informe). No se editaron `spec.md`, `tasks.md` ni código.

## 8. Conclusión

**CON OBSERVACIONES.** Los 7 hallazgos de la vuelta 2 están resueltos y D16 resuelve el pisado de la seña tras un rechazo. Solo quedan menores. Conviene corregir el 1 y el 3 antes de implementar (una línea cada uno); el 2, el 4 y el 5 pueden entrar como ajuste de las tareas 3.1, 3.4c y del test de la etapa 6b.
