# Análisis: logo y estilo de los mails

Informe del 2026-10-29, sobre `dev` v0.105.22. La galería de las 23 plantillas renderizadas está en el artefacto "Mails de Lanzate" (se genera con `@react-email/render` y datos de ejemplo).

## 1. El logo que no aparecía

- El 2026-10-15 se movió `public/logo.png` y `public/logo-mark.png` a `public/brand/logo.png` (commit `759aa6d73`, nuevo logo y nuevas constantes). Las plantillas leen `BRAND_LOGO_URL` (`https://lanzate.app/brand/logo.png`), que está bien.
- `https://lanzate.app/brand/logo.png` responde 200 hoy (se verificó), pero **hasta que `main` recibió esos cambios daba 404**. Los mails enviados en ese período quedaron con la imagen rota, y los clientes de mail (Gmail) guardan en caché el resultado.
- La ruta vieja `https://lanzate.app/logo.png` da 404. Cualquier mail enviado **antes del 15/10** (cuando esa era la ruta) también se ve sin logo.
- Fuera del repositorio: los mails de Supabase Auth (confirmación de cuenta, cambio de email, invitación) se editan en el panel de Supabase y pueden apuntar a la ruta vieja. Eso no se puede ver ni cambiar desde acá.

**Qué se hizo:** `next.config.ts` redirige `/logo.png` y `/logo-mark.png` a `/brand/logo.png` (permanente). Los mails viejos que sigan apuntando a esas rutas recuperan el logo apenas se despliegue.

## 2. Cómo están hechos los mails hoy

Los 23 comparten el mismo encabezado (`EmailHeader`, con el logo) y pie (`EmailFooter`), así que a nivel de estructura son parejos. Lo que no es parejo:

| Hallazgo | Detalle |
|---|---|
| Sin diseño compartido | Los 23 repiten `Html`, `Head`, `Preview`, `Tailwind`, `Body` y `Container`. Un cambio de estilo hay que hacerlo 23 veces |
| Colores sueltos | 37 usos de `#2a2a2a`, 22 de `#1a1a1a`, 13 de `#0f0f0f` y 5 de `#e56c43` escritos a mano en cada archivo |
| Color de marca desactualizado | `BRAND_COLOR` es `#e56c43`. El primario de la app es `oklch(0.68 0.18 35)` (más claro) y el logo es `#FA6C4B` |
| Botones | Solo 5 de 23 tienen botón (`<Button>`); el resto manda el enlace como texto o no tiene acción |
| Esquinas y tipografía | Contenedor `rounded-xl` con fuente genérica, mientras la app ya usa el estilo industrial (esquinas rectas, etiquetas en monoespaciada, marcas en las esquinas) |
| Acciones rojas | El rojo (`#dc2626`) aparece en 3 plantillas con valores distintos al `destructive` de la app |
| Idioma | Todos en español fijo; sin `next-intl` (es una deuda conocida, post lanzamiento) |

## 3. Propuesta
Una rama `refactor/email-design-system`:
1. `EmailLayout`: un solo componente con `Html`, `Head`, `Preview`, `Tailwind`, `Body` y `Container`, que recibe `preview`, `subtitle` y los hijos. Las plantillas pasan a ser solo contenido.
2. Piezas compartidas: `EmailButton`, `EmailSection`/`EmailInfoBlock` (los recuadros de datos), `EmailCode` (el OTP) y `EmailAlertBlock` (aviso de peligro).
3. `constants.ts` con los tokens de la app (primario, fondo, borde, destructivo) en lugar de hex sueltos. Mismo esquema oscuro, ajustado a la marca nueva.
4. Estilo industrial dentro de lo que permiten los clientes de mail: esquinas rectas, etiquetas en monoespaciada, borde fino. Los clientes no soportan todo el CSS (sin `oklch`, poco soporte de `clip-path`), así que los colores van en hex.
5. Probar en Gmail, Outlook y modo oscuro antes de dar la rama por buena (Resend permite enviar a una casilla de prueba).

## 4. Decisiones
1. ¿Mantenemos el fondo oscuro (como hoy) o pasamos a un mail claro con la marca? Los clientes con modo oscuro automático pueden invertir los colores de un diseño oscuro.
2. ¿Incluimos el cambio de idioma (`next-intl`) o queda para después?
3. Los mails de Supabase Auth: ¿los revisamos juntos en el panel? Hay que mirar si usan la ruta vieja del logo.

## 5. Decisiones tomadas (2026-10-30)
1. Se mantiene el diseño **oscuro** (es la marca), reforzado con tablas, colores de fondo explícitos y `color-scheme: dark`. No hay versión clara.
2. Idioma: se deja para cuando haya usuarios en inglés. Los mails de Supabase podrán cambiar de idioma con condicionales del propio template (`{{ if eq .Data.locale "en" }}`) si se guarda el idioma al registrarse.
3. Los mails de Supabase viven en el repo (`supabase/email-templates/`), generados desde las mismas piezas; se pegan en el panel de Supabase.
4. El avatar del remitente (la "L" verde de Gmail) requiere BIMI: `_dmarc` de `lanzate.app` está en `p=none` y hace falta `quarantine` o `reject`, más un certificado de marca (VMC o CMC) para Gmail y Apple Mail. Queda para después del lanzamiento.
