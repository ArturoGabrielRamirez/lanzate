# Revisión 1 del plan: G16 (etapa 6) y G14 (etapa 7)

(Texto entregado por `feature-plan-reviewer`; el entorno del agente no le dejó crear el archivo, lo guardó el coordinador.)

## Resultado: CON OBSERVACIONES

Sin bloqueantes. 4 importantes y 6 menores. El plan respeta las decisiones del usuario. Cubre los requisitos 1 a 16 y la auditoría manual de G16; el requisito 10 está mal verificado (hallazgo 3).

## Hallazgos

1. **Importante.** La regla de vacíos (`spec.md:169`, §6.4 punto 1: «si el botón vive en la barra, no se repite») contradice lo que el plan aplica (`spec.md:133,137`, `tasks.md:102,110`). Órdenes tiene `NewSaleButton` en la barra y el plan agrega «Nueva venta» también en el vacío; Cajas igual; Productos (G4) igual. Propuesta: reescribir el punto 1 con el criterio de D3: la acción de crear va en el vacío si el contenedor puede abrirla sin estado nuevo; si solo vive en la barra o en un diálogo de la página, la línea de apoyo nombra el botón entre comillas. Así la regla explica por qué Campañas, Empleados y Sucursales no llevan botón.
2. **Importante.** El aviso a Arturo está mal ubicado (`tasks.md:163`: antes de la etapa 7). La etapa 6 ya toca zona de Arturo (`signup/page.tsx`, `signup/confirmation/page.tsx`, claves `auth.signup.*`), y según §11 también caen en su zona Campañas, Lotes, Temas, `StoreComingSoon` y las 3 páginas «próximamente». Propuesta: «Tarea 0» al inicio de `tasks.md`: avisar a Arturo con la lista de §11 (correcta según `launch-roadmap-2026-11.md:37-40`).
3. **Importante.** «Reportes de vencimiento ya cumple la regla» es falso (`spec.md:36,140`, `tasks.md:118,131`): en `expiry-reports-container.tsx:44-48` el título es siempre `emptyTitle`, también con filtros. La regla exige el caso con filtros («Ninguno coincide con los filtros») y el contenedor es dueño de los filtros. Tratarlo como una pantalla más: título por caso y acción «Limpiar filtros» (o relajar la regla). `tasks.md:131` afirma que la salida es la barra de filtros: no está en el código.
4. **Importante.** El corte de la etapa 7 «después de Cajas» (`tasks.md:93`) parte el mínimo para el lanzamiento (`tasks.md:171`, `spec.md:259`: regla + Órdenes + Campañas + `StoreComingSoon`), porque `StoreComingSoon` es la última tarea. Propuesta: mover «próximamente» antes de Cajas, o partir en 7A (regla, Órdenes, Campañas, «próximamente») y 7B (Cajas, Lotes, Temas, Empleados, Sucursales, Reportes). Además Temas conserva el título «Sin temas configurados» y la regla dice que el título no dice «sin …»: sumarlo al cambio o declarar la excepción; el test de paridad solo prohíbe «No se encontraron».
5. **Menor.** Números de línea desactualizados: `signup/page.tsx` bloque de ayuda en `:111-122` (no `:96-107`); `signup/confirmation/page.tsx` `tNav` en `:39` (no `:34`).
6. **Menor.** La auditoría manual deja la etapa 6 sin estado válido: «hecha» no admite una espera del usuario. Propuesta: la 7 puede empezar con la tanda 1 de la 6 cerrada; la tanda 2 es «6b», o la 6 se cierra con la tanda 1 y la 6b se abre cuando llegue `reviews/stage-6-audit-1.md`.
7. **Menor.** Las otras 6 pantallas «próximamente» (docs, ajustes, soporte, notificaciones, docs del perfil, `store-detail`) muestran solo «Próximamente» y no cumplen la regla 4. Que `StoreComingSoon` use siempre `notAvailable`, o declarar la excepción.
8. **Menor.** Detalles a dejar escritos: test de «Limpiar filtros» en Cajas (`isFiltered` cuenta `pending` solo si `canSupervise`); el `Link` de «Nueva venta» y «Limpiar filtros» debe ser el de `@/i18n/navigation`; la descripción nueva de Temas puede conservar la invitación a actuar.
9. **Menor.** Promociones: `es.json:7818-7822` es de la tienda pública; el plan decide «no se toca» (D5), distinto de «se alinea con la regla» (req. 8). Confirmar. Dato: `es.json:1994` («Sin campañas activas», panel admin) no está en el pedido; decidir si se anota como pendiente.
10. **Verificado.** Nombres de botones coinciden con el código; tests existentes bien identificados; reglas 6 y 7 de `list-pages-audit.test.ts` no se rompen; la tienda pública queda afuera; sin Prisma ni permisos nuevos.

## Preguntas para el usuario
1. «Contactanos» también en login y reset-password: dejar o quitar ahora (recomendado quitar: 4 archivos, 2 líneas cada uno).
2. Promociones de la tienda pública: confirmar que no se toca (D5).
3. Reportes de vencimiento: título por caso + «Limpiar filtros» (recomendado) o relajar la regla.

## Conclusión
CON OBSERVACIONES. Se puede pasar a implementación corrigiendo los 4 importantes; no hace falta otra vuelta de revisión.
