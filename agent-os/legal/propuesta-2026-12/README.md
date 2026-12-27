# Propuesta de textos legales 2026-12

> Versión provisoria, sin revisión profesional. No es asesoramiento legal.

Versión `propuesta-2026-12 v1`, 2026-12-12. Son **copias con cambios** de los textos provisorios y de los borradores completos, escritas a partir de la auditoría legal (`agent-os/audits/legal-2026-12/`). **No reemplazan nada**: ni `agent-os/legal/01` a `05` ni `agent-os/legal/provisional/` se tocaron, y nada se cargó en `/es/legal`.

## Criterio

- Un texto dice **solo lo que la app hace hoy**. Lo que depende de una función que no existe está en futuro o con redacción neutra, y lleva al lado un comentario `<!-- depende de L-NN-xx -->` con la brecha del consolidado.
- Las referencias a leyes, artículos y plazos **no están en el cuerpo** salvo lo comprobado contra la fuente (con URL y fecha). Lo demás va a la «Nota para el revisor» al pie de cada archivo.
- Cada archivo empieza con la leyenda de versión provisoria y una tabla «Qué cambia respecto de provisional/» (una fila por cambio, con el ID de brecha).
- Los datos del titular (CUIT, domicilio, mail de contacto) figuran **solo** en `01` y `02`. El resto remite a `provisional/README.md`.

## Archivos

| Archivo | Base | Qué cambia (filas de la tabla) |
|---|---|---|
| `01-terminos-y-condiciones.md` | `provisional/01` | 37 |
| `02-politica-de-privacidad.md` | `provisional/02` | 37 (suma tres secciones: perfil público y me gusta, datos en el aparato, otros países) |
| `03-politica-de-cookies.md` | `provisional/03` | 18 (suma uso sin conexión; sacar el marcador pendiente de la línea 37) |
| `04-devoluciones-por-tienda.md` | `agent-os/legal/04` | 18 |
| `05-arrepentimiento.md` | `agent-os/legal/05` | 19 |
| `07-textos-sueltos.md` | no existe | 10 secciones, unos 45 microtextos nuevos (es y en) |

No hay `06`: la numeración sigue la de `agent-os/legal/`, donde `06` es la propuesta de cambios en la app.

## Antes de usarlos

1. Cada texto tiene decisiones abiertas en su nota para el revisor. Las que cambian lo que se construye están en `agent-os/audits/legal-2026-12/00-consolidado.md` sección 12.
2. **`03` sección de uso sin conexión:** describe el PR #595 (v0.117.0), que no tiene verificación cruzada. Publicarla solo cuando ese PR esté desplegado.
3. Los textos que anticipan en futuro algo que falta (botón de baja, «Denunciar», aviso en el checkout, aviso de cambios con plazo, exportación de datos) **no deben publicarse como cumplidos** hasta hacer el cambio de código.
4. `07` redactó las pantallas en «usted»; la app usa «vos» en muchas. Decidir el tono antes de copiarlos.
5. Los números de línea de `messages/*.json` citados son los de la base auditada; revalidar al copiar.

## Cómo pasa un texto aprobado a producción

1. La abogada revisa y aprueba. La lista de preguntas está en `agent-os/legal/07-preguntas-para-la-abogada.md`.
2. Se copia el texto aprobado a `agent-os/legal/provisional/` en una **rama aparte** (con su PR), sacando las notas para el revisor y los comentarios `<!-- depende de ... -->` que ya estén cumplidos.
3. Una persona con acceso al editor `/es/legal` lo pega y lo publica **a mano**. Nada se carga desde código ni desde agentes.
4. Cada publicación de Términos obliga a reaceptar; Privacidad y Cookies no tienen hoy esa obligación (`private-shell.tsx:55`), a diferencia de lo que dice `provisional/README.md:21`.
5. Si cambia el titular (al constituirse la SAS), se actualizan `01` y `02` y se publica una versión nueva.
