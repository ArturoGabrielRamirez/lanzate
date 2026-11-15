# Etapa 18 (Gastos fuera de caja): tests, vuelta 2

Fecha: 2026-11-15. Rama `feature/cash-store-expenses`, sin commits. Antes: `reviews/stage-18-tests-1.md` (`BLOQUEADO` solo
porque la base de pruebas estaba apagada). Revisión de código previa: `reviews/stage-18-code-review-2.md` (`LISTO`).

## Resultado

**LISTO.** Con la base de pruebas levantada, `store-expenses.dbtest.ts` pasa entero (14/14), dos veces seguidas. La
regresión de base de la etapa 17 (`balance.dbtest.ts`) pasa 27/27. Los unitarios del área siguen pasando, `tsc` queda en 0
y `eslint` no marca nada. Los 4 tests que fallaron en la corrida del coordinador eran **un error del test, no del código**.
No cambió ningún archivo de la app.

## Diagnóstico de las 4 fallas

En la corrida del coordinador fallaron los 4 tests del bloque "en el balance según su categoría (criterio de terminado)":
"con costos", "el flujo suma los cinco", "filtro de sucursal" y "otra tienda no ve nada". La salida de bun muestra el orden
real: los 4 tests del describe anidado **"anular" corrieron antes** que los tests propios de su describe padre. Con bun
1.2.2, los tests de un describe anidado corren antes que los tests de su padre. Es el mismo problema de orden que ya
habíamos visto con los `beforeAll` anidados en las etapas 12 y 13.

Las 4 fallas salen de eso:
- "anular" anula el gasto "Otro" de Centro (1500,50) antes de que se lea el balance. Por eso "con costos" no tiene la
  línea `OTHER_EXPENSE` (el diff "esperaba 6 líneas, recibió 0" es el bloque del objeto que faltaba), el flujo da 360000
  en vez de 361500,50 y el filtro de Centro da `[-20000]` en vez de `[-20000, -1500.5]`.
- "anular" inserta directamente un gasto en la otra tienda ("De la otra tienda", día 12) para probar que no se puede anular
  desde esta. Por eso, cuando después corre "otra tienda no ve nada de esta", la otra tienda sí tiene un gasto propio. El
  servicio filtra bien por `storeId`: el gasto que aparece es de la otra tienda, no de esta.

No había datos de una corrida anterior (`cleanup()` corre al principio, filtrando por el mail del dueño), y los días y el
período están bien. El código de la app hace lo que pide el spec: `get-balance-store-expenses.data.ts` y
`list-balance-store-expenses.data.ts` filtran por `storeId`, por la sucursal solo si viene y, en el primer caso, por
`voidedAt: null`.

**Corrección (solo en el test):** "anular" pasa a ser un describe de **primer nivel**, después del del balance, y no uno
anidado. La siembra `once()` (`seed` y `centroOtherId`) sube a nivel de archivo para que la compartan los dos bloques.
Sumé un comentario que explica por qué no puede estar anidado. No cambió ningún caso ni ninguna aserción.

## Tests escritos o cambiados en esta vuelta

- `__tests__/features/cash-registers/store-expenses.dbtest.ts`: solo cambió la estructura, como se explica arriba. Los 14
  casos son los mismos que en `reviews/stage-18-tests-1.md` §5. Los demás archivos de la vuelta 1 no cambiaron.

## Corridas

| Comando | Resultado |
|---|---|
| `TEST_DATABASE_URL=…54322/lanzate_test bun run test:db store-expenses` (antes de corregir) | 10 pasan, 4 fallan. Reproduce la corrida del coordinador; en la salida, "anular" corre antes que los tests del balance |
| `TEST_DATABASE_URL=… bun run test:db store-expenses` (después de corregir) | **1/1 archivo, 14 pasan, 0 fallan** (crear 5, balance 5, anular 4) |
| la misma corrida, repetida | 14/14 (sirve para repetir, no deja datos colgados) |
| `TEST_DATABASE_URL=… bun run test:db cash-registers/balance` (regresión de la etapa 17) | **1/1 archivo, 27 pasan, 0 fallan** |
| `bun run test store-expense` | 4/4 archivos, 94 tests, 0 fallas |
| `bun run test cash-registers/balance` | 4/4 archivos, 73 tests, 0 fallas |
| `bun run test cash-registers/build-balance` | 1/1 archivo, 13 tests, 0 fallas |
| `bunx tsc --noEmit` | 0 errores en todo el repo |
| `bunx eslint __tests__/features/cash-registers/store-expenses.dbtest.ts` | sin errores ni advertencias |

## Hallazgos

No encontré errores en el código de la app. Los dos menores ya conocidos de la vuelta 1 siguen igual:
1. **menor (ya conocido)**, `features/cash-registers/utils/is-store-receipt-url.ts:28-33`. Un `%2F` pasa la validación
   (revisión 2, menor 1). Si no se corrige, conviene anotarlo en `HALLAZGOS.md`.
2. **menor (ya conocido)**, `features/cash-registers/components/balance/store-expense-dialog.tsx:59`. El `max` de la
   fecha se calcula al abrir el diálogo (revisión 2, menor 2). El servidor valida "hoy" en cada llamada.

## Preguntas para el usuario

Ninguna.

## Prueba manual

Se hace en el servidor que ya tenés levantado, en la tienda `lo-de-mauri`, en
`/stores/lo-de-mauri/analytics/balance` (con el prefijo de idioma si tu servidor lo usa, por ejemplo `/es/...`).
Necesitás:
- el dueño;
- un empleado **con** "Ver reportes";
- un empleado **sin** "Ver reportes";
- una foto cualquiera (un ticket);
- un celular con cámara.

### A. Camino feliz y foto (dueño, en la compu)
1. Entrá como dueño a Balance y tocá **"Nuevo gasto"** (está al lado de "Exportar CSV").
   - Se abre "Nuevo gasto fuera de caja".
   - Sucursal: "Toda la tienda".
   - Fecha: hoy.
2. Completá Categoría "Gastos del local", Monto `300.000`, Motivo "Alquiler de noviembre", y subí una foto en "Foto del
   comprobante".
   - Mientras sube, tocá **Cancelar**: el diálogo **no** se cierra y aparece "Esperá a que termine de subirse la foto."
   - Esperá a que la miniatura quede subida.
3. Tocá **"Registrar gasto"**.
   - Aparece "Gasto registrado" y el diálogo se cierra.
   - La página se recarga sola.
4. Pasá a la vista **"Resultado"**, con "con costos y gastos".
   - Aparece la línea "Gastos del local", fuera de caja, con −$ 300.000, y el total baja en esa cifra.
   - Con "sin costos y gastos", esa línea no aparece.
5. Debajo de la vista, en **"Detalle de gastos fuera de caja"**:
   - aparece el gasto con la fecha de hoy y "Toda la tienda", el motivo y $ 300.000;
   - tiene un ícono de imagen ("Ver comprobante").
6. Tocá el ícono: la foto **se ve** en grande.
   - Si sale rota, el bucket `receipts` no es público o falta su host en `next.config`. Copiá la URL de la foto, abrila en
     otra pestaña y verificá que tenga la forma
     `https://<proyecto>.supabase.co/storage/v1/object/public/receipts/<id de la tienda>/...`.

### B. Anular (dueño)
1. En el detalle, tocá **"Anular"** en el gasto del paso A.
   - Se abre "Anular gasto", con la categoría y el monto.
   - Tocá "Anular gasto" sin escribir motivo: pide el motivo.
2. Escribí "Cargado de prueba" y confirmá.
   - Aparece "Gasto anulado" y la página se recarga.
   - En "Resultado" ya no está la línea de −$ 300.000.
   - En "Flujo de caja", el total de gastos fuera de caja bajó.
   - En el detalle, el gasto sigue **tachado**, con el badge "Anulado", "Motivo de la anulación: Cargado de prueba" y sin
     botón "Anular".
3. Abrí la misma página en otra pestaña **antes** de anular otro gasto, anulalo en una pestaña e intentá anularlo en la
   otra.
   - La segunda avisa que ya estaba anulado, cierra el diálogo y recarga la lista.

### C. Categorías, sucursal y cancelar con foto
1. **"Nuevo gasto"** con Sucursal = una sucursal (por ejemplo Centro), Categoría "Pago a proveedor", $ 15.000.
   - En "Resultado" **no resta**: aparece en "Información (no resta)" como fuera de caja.
2. Lo mismo con "Retiro del dueño": va a información, no resta.
3. Lo mismo con "Adelanto de sueldo" y "Otro": restan, cada uno en su línea de fuera de caja.
4. Filtrá por la sucursal Centro.
   - En el detalle se ven solo los gastos de Centro; el de "Toda la tienda" no aparece.
5. Filtrá por una caja o un cajero.
   - El detalle de gastos desaparece, y el bloque de gastos avisa que se ven sin esos filtros.
6. **"Nuevo gasto"**, subí una foto, esperá a que quede subida y tocá **Cancelar** (o Escape).
   - El diálogo cierra.
   - En Supabase Storage → `receipts/<id de la tienda>/`, ese archivo **ya no está**.
7. En la lista de categorías, no aparece "Retiro al cierre" ni ninguna de ingreso.

### D. Fecha futura
1. **"Nuevo gasto"**: en el selector de fecha no se puede elegir mañana.
2. Escribí mañana a mano en el campo y tocá "Registrar gasto".
   - El navegador (o el formulario) lo rechaza y no se crea nada.
3. Opcional, con DevTools: sacale el atributo `max` al input de fecha, poné mañana y registrá.
   - Tiene que salir "La fecha del gasto no puede ser posterior a hoy.", y no aparece ningún gasto.
4. Una fecha pasada (por ejemplo, hace 3 días) se registra y aparece en ese día, si el período la incluye.

### E. Celular y cámara
1. En el celular, entrá como dueño a Balance y tocá **"Nuevo gasto"**: abre como panel desde abajo (drawer).
2. En "Foto del comprobante", tocá el botón de **cámara**.
   - Pide permiso y abre la cámara trasera.
3. Sacá la foto del ticket: queda subida en la miniatura.
4. Registrá el gasto y abrí "Ver comprobante" en el celular: la foto se ve.
5. Volvé a la compu y recargá Balance: el gasto está, con su foto.

### F. Permisos
1. **Empleado con "Ver reportes":** entra a Balance, crea un gasto con foto y lo anula. Todo funciona igual que con el
   dueño.
2. **Empleado sin "Ver reportes"** (sacáselo en Empleados y volvé a entrar con él):
   - entrar a `/stores/lo-de-mauri/analytics/balance` da **404**;
   - el menú o la tarjeta de Analíticas no lleva al balance.
3. (Opcional) Con el empleado sin permiso, cualquier llamada a crear o anular la rechaza el servidor. Esto ya está
   cubierto por los tests unitarios.

### G. Sin conexión
1. Con Balance abierto, abrí "Nuevo gasto", completalo y poné el navegador en **modo avión** (DevTools → Network →
   Offline).
2. Tocá "Registrar gasto".
   - Aparece un error y el diálogo **queda abierto**, con los datos.
   - No se crea nada. Los gastos fuera de caja no se encolan sin conexión; eso es de la etapa 19, y solo para turnos.
3. Volvé a tener conexión y registrá de nuevo: se crea **uno solo**.
4. Sin conexión, subir una foto falla y la miniatura queda en error. Podés cerrar el diálogo, y no queda ningún archivo
   en Storage.

### H. Historial de actividad
1. En la página de actividad de la tienda, aparecen "Gasto fuera de caja registrado" y "Gasto fuera de caja anulado"
   (con el texto en español), con su usuario.

## Archivos tocados

- `__tests__/features/cash-registers/store-expenses.dbtest.ts` ("anular" pasa a primer nivel y la siembra sube a nivel de archivo)
- `agent-os/specs/2026-11-10-cajas/reviews/stage-18-tests-2.md` (este informe)
- `agent-os/specs/2026-11-10-cajas/tasks.md` (estado de la etapa 18)
