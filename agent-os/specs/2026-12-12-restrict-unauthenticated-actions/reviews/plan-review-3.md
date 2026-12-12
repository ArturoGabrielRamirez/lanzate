# Revisión del plan, vuelta 3

Resultado: **CON OBSERVACIONES** (sin bloqueantes ni importantes; 5 menores, todos sobre `oauth-photo`, y ninguno impide empezar las etapas 1 a 6).

## 1. Hallazgos de la vuelta 2: ¿resueltos?

| # | Hallazgo | Estado | Dónde |
|---|---|---|---|
| 1 | `oauth-photo` rompería la foto de Facebook con `manual` plano | Resuelto en el plan: spec 4.10 (opción A), decisión 10.12 (la decide Arturo), tasks etapa 7 con caso Facebook en la prueba manual. Huecos del diseño en la sección 3. | spec 4.10, 10.12; tasks 7 |
| 2 | Etapa 2 pesada, merge en orden | Resuelto. `"use server"` pasó a la etapa 3, propia. Tasks etapa 2 dice «se mergean en orden» y la estimación repite el orden. | tasks 2, 3, estimación |
| 3 | Cadena transitiva de `"use server"` | Resuelto. Spec 4.11 y tasks etapa 3 piden el Grep transitivo por los barrels y `tsc` más `build` o carga de `/products` y `/dashboard`. | spec 4.11; tasks 3 |
| 4 | Razón falsa de `oauth-photo` (visitante) | Resuelto. Corregida en la sección 2, 4.10 y 10.9, que queda como pregunta a Arturo sin implementar. | spec 2, 4.10, 10.9 |
| 5 | Cifras desparejas | Resuelto. Spec 11 y tasks dicen «2,8 a 3,4 días más 0,5». La suma de las etapas de tasks da 2,85 a 3,35, coherente. | spec 11; tasks |

## 2. Renumeración a 8 etapas: referencias cruzadas

Revisadas las secciones 2, 5, 9, 10, 11, 12 y tasks.md. No hay referencias rotas:

- Spec 2: la #8 va a la etapa 5 y la firma de `getBillingHistoryAction` a la 6. Correcto.
- Spec 5: tipos en etapas 1 y 2; `oauth-photo` en 4.10 y etapa 7; el cierre en la 8.
- Spec 9: etapas 1 a 8 coinciden con tasks. Los tests obligatorios están en las etapas 1 y 5 (correcto).
- Spec 10: 10.9 y 10.12 apuntan a la etapa 7; 10.11 a la 3.
- Spec 11: mínimas 1 a 4, inertes 5 y 6, `oauth-photo` 7, documentos 8. Coincide con tasks.
- Spec 12 y tasks etapa 8 («depende de 1 a 7»): coherentes.
- Las secciones «Cambios por revisión 1» (líneas 362-371) conservan la numeración vieja. Es una nota histórica y la sección de la revisión 2 lo avisa. Aceptable.

Detalle menor (hallazgo 5 abajo): el nombre de la constante no coincide entre secciones.

## 3. Hallazgos nuevos

Todos `menor`. Contra `app/api/oauth-photo/route.ts` de hoy (45 líneas, `fetch(src)` en `:32`, `arrayBuffer()` en `:35`, `?? 'image/jpeg'` en `:38`).

1. **menor. Diseño de redirecciones: lo que cubre y lo que le falta decir.**
   Cubierto y sin hueco:
   - `fbcdn.net.evil.example` falla con `host === s || host.endsWith('.' + s)`.
   - `evilfbcdn.net` también falla, porque exige el punto.
   - Redirección a IP: un literal no coincide con ningún sufijo ni con la lista de hosts.
   - `http:` se rechaza.
   - El tope de saltos es 3.
   - El destino no se pide antes de validarlo.
   - El tope de bytes y `image/*` se aplican a la respuesta final.

   Faltan tres precisiones que el texto no dice (spec 4.10 y tasks 7):
   - (a) Comparar con `url.hostname` y no con `url.host` (que incluye el puerto). Dicho así, `fbcdn.net:8443` quedaría pasando la lista pero con otro puerto. Propuesta: exigir también `url.port === ''` en cada salto, además de `https:`. El código de hoy ya usa `hostname` en `:27`.
   - (b) El **primer** `src` hoy no exige `https:` (`:27` solo mira el host). El diseño nuevo exige `https:` solo en los `Location`. Propuesta: aplicar la misma función de validación (protocolo, puerto, host) al `src` inicial y a cada salto.
   - (c) Sin credenciales en la URL: exigir `username === ''` y `password === ''`. Es redundante con el host, pero es una línea y cierra el caso.

2. **menor. Falta un tiempo máximo y liberar las respuestas intermedias.**
   - El tope de 2 MiB no protege contra un origen que gotea bytes (el `fetch` de hoy no tiene `AbortSignal`).
   - Con la lectura en streaming, una descarga lenta mantiene la función abierta hasta el límite de la plataforma.
   - Cada 3xx intermedia deja el cuerpo sin consumir.
   - Propuesta: `signal: AbortSignal.timeout(~5000)` en cada `fetch`, o uno compartido para todo el bucle, y `await response.body?.cancel()` en cada 3xx y al responder 413/415. Se puede probar con `fetch` mockeado (el mock verifica que se pasa `signal`).

3. **menor. `image/*` incluye `image/svg+xml`.**
   - La ruta sirve el cuerpo desde nuestro propio origen con `Cache-Control` público.
   - Si un origen permitido devolviera un SVG (los tres hosts también alojan contenido de usuarios), abrir `/api/oauth-photo?src=...` como página ejecutaría su script con nuestro origen.
   - El riesgo es bajo, pero la corrección cuesta una línea.
   - Propuesta: responder 415 a `image/svg+xml`, o una lista corta (`jpeg`, `png`, `webp`, `gif`), y agregar `X-Content-Type-Options: nosniff` en la respuesta. Sumar un caso al test de la etapa 7.

4. **menor. `fbsbx.com` y `googleusercontent.com` como sufijos de destino son amplios.**
   - Alojan contenido de usuarios en cualquier subdominio.
   - El texto ya los condiciona a la prueba manual y a justificarlos por escrito, lo cual está bien.
   - Propuesta: si la prueba manual los pide, preferir el host exacto observado (`lh4.googleusercontent.com`, por ejemplo) y no el sufijo completo.

5. **menor. Nombres inconsistentes de la constante.**
   - Spec 4.10 (línea 162) habla de `OAUTH_PHOTO_REDIRECT_HOSTS`, y el resto del spec y tasks usan `OAUTH_PHOTO_REDIRECT_HOST_SUFFIXES`.
   - Unificar en `OAUTH_PHOTO_REDIRECT_HOST_SUFFIXES`.

## 4. Lo que se verificó y está bien

- La lectura en streaming con tope sobre la respuesta final cubre el cuerpo sin `Content-Length` o con `Content-Length` mentiroso. Cuenta bytes ya descomprimidos, así que tampoco hay bomba de compresión.
- Con `redirect: 'manual'` en el runtime de Node, `fetch` devuelve la 3xx real (no una respuesta opaca) y se puede leer `Location`.
- Los tests previstos (spec 9 y tasks 7) incluyen los casos de seguridad pedidos: sufijo falso, `http:`, `169.254.169.254`, más de 3 saltos, sin segunda petición, 415.
- La decisión 10.12 queda explícitamente en manos de Arturo, y la etapa 7 lo exige antes de implementar.
- No se encontraron requisitos sin cobertura nuevos ni decisiones del usuario reinterpretadas; la cobertura de la vuelta 2 no cambió.

## Conclusión

CON OBSERVACIONES. Sin bloqueantes ni importantes. Los 5 hallazgos de la vuelta 2 están resueltos, la renumeración a 8 etapas no dejó referencias rotas y el diseño de `oauth-photo` opción A no tiene huecos de SSRF por sufijo ni por IP. Los 5 menores se pueden resolver editando solo el texto de 4.10 y la etapa 7, y no hacen falta para empezar las etapas 1 a 6.

## Archivos tocados

- `agent-os/specs/2026-12-12-restrict-unauthenticated-actions/reviews/plan-review-3.md` (nuevo). No se tocó código ni el plan.
