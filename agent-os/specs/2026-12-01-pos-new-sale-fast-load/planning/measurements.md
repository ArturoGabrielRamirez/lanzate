# POS /new-sale: carga inicial rápida: mediciones

Cómo se mide (ver `tasks.md`, «Cómo se mide»): Chrome DevTools, pestaña Network, «Disable cache», red «Fast 4G», CPU «4x slowdown», **3 repeticiones por medición, se anota la mediana**. Servidor local con `bun run build` y `bun start` (nunca `bun dev`). Una cuenta con **dos o más** tiendas (la recordada no es la primera), en modo de cajas «Obligatorio», con turno abierto y otra pasada sin turno, en escritorio; M1 también en teléfono (modo móvil de DevTools).

**M1 (cantidad de pedidos) es la métrica estable.** Los milisegundos de M2 a M6 son orientativos: se comparan «antes» y «después» en la misma máquina, no se leen como valores absolutos.

**Quién carga qué:** el «antes» (M1 a M5) lo carga el usuario **una sola vez, antes de mergear la etapa 4**. El «después» se carga al cerrar las etapas 2, 3, 4, 6 y 7. M6 solo se mide en la etapa 5 (una vez antes y una después).

Máquina y fecha del «antes»: PC de Horacio, 2026-12-04. Medido por Claude con el Chrome de Horacio (sesión iniciada por Horacio) sobre el commit `e2f759cdf` (último antes de la etapa 4), con `bun run build` + `bun start`, tienda «Lo de Mauri», sucursal principal, **sin turno de caja abierto**, escritorio. **Sin límites de red ni de CPU** (no se pudieron fijar «Fast 4G» ni «4x slowdown» desde la herramienta) y con la caché normal del navegador: los milisegundos no son comparables con una medición con DevTools; M1 sí lo es. Falta cargar M2, M3 y M4 y M1 en teléfono.

| Métrica | Qué se anota | Antes | Después etapa 2 | Después etapa 3 | Después etapa 4 | Después etapa 5 | Después etapa 6 | Final (etapa 7) |
|---|---|---|---|---|---|---|---|---|
| M1 escritorio | Pedidos `POST` con `Next-Action` desde que se pide `/new-sale` hasta que se ve la grilla (filtro Fetch/XHR, Name = `new-sale`) | **11** (3 pasadas: 11, 11, 11; sin turno) | | | | | | |
| M1 teléfono | Igual, en modo móvil de DevTools | | | | | | | |
| M2 | Tiempo hasta ver el nombre de la tienda y de la sucursal en la barra | | | | | | | |
| M3 con turno | Tiempo hasta poder vender: grilla visible y el buscador acepta texto (modo «Obligatorio», turno abierto) | | | | | | | |
| M3 sin turno | Ídem, sin turno («Para vender, abrí una caja») | | | | | | | |
| M3 cambio de tienda | Ídem, al cambiar de una tienda «Obligatorio» a otra (etapa 2, revisión 2 E) | | | | | | | |
| M4 con campaña | Pedidos y tiempo de una búsqueda: de la última tecla al primer resultado | | | | | | | |
| M4 stock vencido | Ídem | | | | | | | |
| M4 sin resultados | Ídem | | | | | | | |
| M5 `/es/new-sale` | `TTFB` del documento (Network → Timing). Orientativo: el criterio es que no empeore | **1445 ms** (693, 1901, 1445; mucha dispersión) | | | | | | |
| M5 `/es/dashboard` | Ídem | **796 ms** (1212, 769, 796) | | | | | | |
| M6 JS transferido | JS transferido en la carga inicial de `/new-sale` (Network → JS, «transferred») | | | | | | | |
| M6 build | Tamaños de ruta de la salida de `bun run build` | | | | | | | |

## Etapa 7: consulta de búsqueda e índices

_Se completa en la etapa 7: `EXPLAIN (ANALYZE, BUFFERS)` de `search-pos-products.data.ts` con 5.000 y 20.000 productos (texto común, raro y sin resultados), y `getTopProductsByStoreData` con 20.000 órdenes y 60.000 líneas._

## Notas

- Etapa 4: `getLegalContentService('TERMS')`, `headers()` y `getTranslations('onboarding')` arrancan junto con `requireAuth`, y la suscripción y la primera tienda corren juntas después de las puertas. Ahorro esperado: de 1 a 2 idas a la base.
