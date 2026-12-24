# Etapa 7, revisión de código, vuelta 1

Archivos: `app/api/oauth-photo/route.ts`, `features/profile/constants/oauth-photo.constants.ts`, `features/profile/utils/is-allowed-oauth-photo-url.ts` (nuevo). Decisiones aplicadas: 10.9-A (sesión) y 10.12-A (redirecciones a mano). `tsc` y `eslint` sobre los tres archivos: sin errores.

## Veredicto: CON OBSERVACIONES

Sin bloqueantes. Un importante (caché pública) y dos menores.

## Atención especial

1. **Bypass de la validación de host: no encontré ninguno.** `new URL` normaliza antes de validar.
   - Userinfo (`https://lh3.googleusercontent.com@evil`): `username`/`password` no vacíos o `hostname` distinto, rechazado.
   - Puerto: `:8443` rechazado; `:443` se normaliza a `''` y es el mismo host, inocuo.
   - Mayúsculas: `hostname` ya viene en minúsculas, más `toLowerCase()`.
   - Punto final (`host.com.`): el `hostname` conserva el punto, no está en la lista, rechazado (falla cerrado).
   - IPv6 (`[::1]`) e IPs: no coinciden con ningún host ni sufijo.
   - `fbcdn.net.evil.example` y `evilfbcdn.net`: no igualan `fbcdn.net` ni terminan en `.fbcdn.net`.
   - `Location` relativo o `//evil`: se resuelve contra la URL actual y se valida igual.
   - `http:` rechazado.
   - Los sufijos de redirección solo valen en saltos (`allowRedirectHosts`), no en el `src` inicial.
2. **Ningún salto se pide sin validar.** El `src` se valida antes del primer `fetch` (403) y cada `Location` antes de asignar `current`. El bucle hace como máximo 4 peticiones (3 saltos seguidos). Un 3xx en el salto 3 lanza error. `body.cancel()` se llama en cada 3xx. El `signal` de timeout cubre también la lectura del cuerpo.
3. **2 MiB en streaming: correcto.** Revisa `Content-Length`, cuenta bytes por chunk, cancela el lector al pasar el tope y devuelve 413. Un `Content-Length` ausente da `Number(null) = 0`, así que sigue al conteo. Memoria acotada a 2 MiB. 415 para tipos fuera de la lista (SVG y vacío incluidos), `nosniff` en el 200, sin respaldo `image/jpeg`.
4. **Caché: ver hallazgo 1.**
5. **Llamadores del front: mandan cookies.** Los dos componentes arman `/api/oauth-photo?src=...` y lo consume `features/global/components/media/gallery/selectable-tile.tsx:36` con un `<img>` nativo del mismo origen, que envía cookies. No pasa por `next/image` (que pediría desde el servidor sin cookies y daría 401). Ambos se muestran solo tras estar logueado.

## Hallazgos

### 1. Importante: `Cache-Control: public` en una ruta que ahora exige sesión (`route.ts:140`)
`public, max-age=3600, stale-while-revalidate=86400` permite a un caché compartido (CDN o proxy) guardar la respuesta y servirla a alguien sin sesión, sin pasar por `requireAuth`. Eso anula la decisión 10.9-A. En Vercel, `max-age` sin `s-maxage` no suele cachearse en el edge, así que hoy el riesgo es bajo, pero depende de la plataforma y es la cabecera equivocada para una ruta con auth.
**Qué cambiar:** usar `private, max-age=3600, stale-while-revalidate=86400`. El navegador conserva el beneficio (es la foto del propio usuario). Opcional: `Vary: Cookie`. Anotarlo en `spec.md` 4.10, que dice que el caché público "no cambia".

### 2. Menor: `class UpstreamError extends Error` (`route.ts:14`)
El proyecto usa funciones, no clases (memoria `feedback_no_classes`). La clase solo se lanza y nunca se distingue con `instanceof`, porque el `catch` final es genérico. **Qué cambiar:** lanzar `new Error(...)` y borrar la clase.

### 3. Menor: cualquier fallo de `requireAuth` responde 401 (`route.ts:66-69`)
Una caída de base de datos o de Supabase también da 401 "Autenticación requerida". Es aceptable (falla cerrado), así que no hace falta cambiarlo. Dejarlo anotado.

## Pendiente de la etapa
- No existe `__tests__/app/api/oauth-photo-route.test.ts`, que `tasks.md` etapa 7 pide. Va a la fase de tests de la etapa. Debe cubrir los casos de la lista de tasks más los de bypass de arriba (userinfo, puerto, punto final, `//evil` en `Location`, `evilfbcdn.net`), 401 sin sesión y que no haya segunda petición cuando el salto no pasa.
- La prueba manual (Google, Facebook, 403, 401) es de Arturo. Sigue pendiente.

## Redocumentación
- `tasks.md`: no se edita (indicación del coordinador). Las casillas de código se pueden marcar al aplicar el hallazgo 1. Estado sugerido: `en revisión`.
- `spec.md`: nada que agregar hasta decidir el hallazgo 1 (si se acepta `private`, anotarlo en "Lo que cambió al implementar").
- `refactor-log.md`: no aplica (sin UI). `legal/06`: lo hace la etapa 8.
