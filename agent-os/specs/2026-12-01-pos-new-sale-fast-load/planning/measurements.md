# POS /new-sale: carga inicial rápida: mediciones

Cómo se mide (ver `tasks.md`, «Cómo se mide»): Chrome DevTools, pestaña Network, «Disable cache», red «Fast 4G», CPU «4x slowdown», **3 repeticiones por medición, se anota la mediana**. Servidor local con `bun run build` y `bun start` (nunca `bun dev`). Una cuenta con **dos o más** tiendas (la recordada no es la primera), en modo de cajas «Obligatorio», con turno abierto y otra pasada sin turno, en escritorio; M1 también en teléfono (modo móvil de DevTools).

**M1 (cantidad de pedidos) es la métrica estable.** Los milisegundos de M2 a M6 son orientativos: se comparan «antes» y «después» en la misma máquina, no se leen como valores absolutos.

**Quién carga qué:** el «antes» (M1 a M5) lo carga el usuario **una sola vez, antes de mergear la etapa 4**. El «después» se carga al cerrar las etapas 2, 3, 4, 6 y 7. M6 solo se mide en la etapa 5 (una vez antes y una después).

Máquina y fecha del «antes»: PC de Horacio, 2026-12-04. Medido por Claude con el Chrome de Horacio (sesión iniciada por Horacio) sobre el commit `e2f759cdf` (último antes de la etapa 4), con `bun run build` + `bun start`, tienda «Lo de Mauri», sucursal principal, **sin turno de caja abierto**, escritorio. **Sin límites de red ni de CPU** (no se pudieron fijar «Fast 4G» ni «4x slowdown» desde la herramienta) y con la caché normal del navegador: los milisegundos no son comparables con una medición con DevTools; M1 sí lo es. Falta cargar M2, M3 y M4 y M1 en teléfono.

| Métrica | Qué se anota | Antes | Después etapa 2 | Después etapa 3 | Después etapa 4 | Después etapa 5 | Después etapa 6 | Final (etapa 7) |
|---|---|---|---|---|---|---|---|---|
| M1 escritorio | Pedidos `POST` con `Next-Action` desde que se pide `/new-sale` hasta que se ve la grilla (filtro Fetch/XHR, Name = `new-sale`) | **11** (3 pasadas: 11, 11, 11; sin turno) | | **11** en total con la rama hasta la etapa 6 + 1 (2 pasadas válidas: 11 y 11; ver notas) | | | | |
| M1 teléfono | Igual, en modo móvil de DevTools | | | | | | | |
| M2 | Tiempo hasta ver el nombre de la tienda y de la sucursal en la barra | | | | | | | |
| M3 con turno | Tiempo hasta poder vender: grilla visible y el buscador acepta texto (modo «Obligatorio», turno abierto) | | | | | | | |
| M3 sin turno | Ídem, sin turno («Para vender, abrí una caja») | | | | | | | |
| M3 cambio de tienda | Ídem, al cambiar de una tienda «Obligatorio» a otra (etapa 2, revisión 2 E) | | | | | | | |
| M4 con campaña | Pedidos y tiempo de una búsqueda: de la última tecla al primer resultado | | | | | | | |
| M4 stock vencido | Ídem | | | | | | | |
| M4 sin resultados | Ídem | | | | | | | |
| M5 `/es/new-sale` | `TTFB` del documento (Network → Timing). Orientativo: el criterio es que no empeore | **1445 ms** (693, 1901, 1445; mucha dispersión) | | | **948 ms** (948, 1348, 883) | | | |
| M5 `/es/dashboard` | Ídem | **796 ms** (1212, 769, 796) | | | **779 ms** (1159, 729, 779) | | | |
| M6 JS transferido | JS transferido en la carga inicial de `/new-sale` (Network → JS, «transferred») | | | | | | | |
| M6 build | Tamaños de ruta de la salida de `bun run build` | | | | | | | |

## Etapa 7: consulta de búsqueda e índices

_Se completa en la etapa 7: `EXPLAIN (ANALYZE, BUFFERS)` de `search-pos-products.data.ts` con 5.000 y 20.000 productos (texto común, raro y sin resultados), y `getTopProductsByStoreData` con 20.000 órdenes y 60.000 líneas._

## Notas

- «Después», 2026-12-04: medido sobre la rama `perf/pos-new-sale-fast-load` hasta `af34c73a9` (etapas 4, 3, 8, 8b, 6 y 1; la 1 no tiene efecto visible y la 2 no está hecha), mismas condiciones que el «antes» (sin límites de red ni CPU, misma cuenta, sin turno). Se cargó en las columnas de las etapas 3 y 4.
- **M1 no baja con las etapas 3 y 4, y es lo esperado:** el total sigue en 11 porque la etapa 3 solo atrasa los dos pedidos de los widgets (siguen saliendo, pero después de la grilla) y la 4 no cambia pedidos del navegador. El total solo baja con las etapas 1 y 2 (arranque en un pedido). Lo que la etapa 3 mejora es **cuándo** se ve la grilla, y eso aún no está medido.
- Línea de tiempo de una carga «después» (milisegundos desde el inicio de la navegación): FCP y LCP 1300 ms; 11 pedidos `POST` que corren **uno atrás del otro** (cada uno arranca cuando termina el anterior): el primero a 1338 ms y el último termina a 8358 ms. Línea de tiempo del código **anterior** (`e2f759cdf`, 3 pasadas, mismo método): los 11 pedidos también van en serie; el último termina a 6635, 6221 y 7370 ms (mediana 6635 ms); FCP y LCP 1180, 772 y 940 ms (mediana 940 ms); el primer pedido arranca entre 858 y 1319 ms. Con una sola pasada «después» (último pedido a 8358 ms, FCP 1300 ms) no hay diferencia que se pueda afirmar: la serie de 11 pedidos sigue siendo la misma y la etapa 3 solo reordena cuáles salen antes. **Para comparar bien hay que repetir el «después» 3 veces.** No se identificó qué pedido es cada uno ni cuándo se ve la grilla (M3), que necesita el cronómetro visual o la línea de tiempo de DevTools.
- **M5, corregido:** el «antes» de `/es/new-sale` tiene 6 muestras (693, 1901, 1445 y 966, 681, 833; mediana ≈ 900 ms) y el «después» 3 (948, 1348, 883; mediana 948 ms). La diferencia entra en la dispersión: **no hay mejora ni empeoramiento que se pueda afirmar**. `/es/dashboard`: 796 → 779 ms, igual. El criterio del plan era que no empeore: se cumple. La tabla muestra 1445 ms como «antes» por ser la mediana de las tres primeras muestras; la comparación válida es con ≈ 900 ms.
- Etapa 4: `getLegalContentService('TERMS')`, `headers()` y `getTranslations('onboarding')` arrancan junto con `requireAuth`, y la suscripción y la primera tienda corren juntas después de las puertas. Ahorro esperado: de 1 a 2 idas a la base.
