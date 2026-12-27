# Etapa 2: informe de tests, vuelta 1

Resultado: **LISTO** (0 hallazgos). Informe del tester, guardado por el coordinador. Verificado por el coordinador: el test nuevo por ruta completa 14 en verde; `proxy` 43 tests (3 archivos), `build-login-redirect` 11, `resolve-auth-redirect` 14, todos en verde; `eslint` limpio.

## Tests escritos (sin base ni red)
| Archivo | Casos | Qué cubre |
|---|---|---|
| `__tests__/features/subdomain/get-foreign-store-redirect-path.test.ts` (nuevo) | 14 | Otra tienda: `/s/other` → `/es`, `/en/s/other` → `/en`, con ruta y query, `/s/` y `/s//x` → `/es`, `/ab/s/other` → `/es`, `/s/%ZZ` → `/es`. Propia o ruta que no es de tienda → `null`: `/en/s/mine`, `/s/mine`, `/s/Mine`, subdominio `MINE`, `/s/m%69ne`, `/en/login`, `/`, `/es`, `/en/dashboard`, `/EN/s/x`, `/s`, `/en/s`. Sin bucle: el destino pasado otra vez por la función da `null` |
| `__tests__/proxy/proxy.test.ts` (ampliado, +7) | 7 | Contra el `proxy` real con `host: lo-de-mauri.localhost:3000`: `/en/s/test?x=1` → 307 a `/en` sin query; `/s/test` → `/es`; `/en/s/lo-de-mauri` y `/en/s/Lo-De-Mauri` no redirigen; el mismo pedido en `localhost:3000` (modo ruta) no redirige; el destino no redirige y se reescribe a `/<loc>/s/lo-de-mauri`; ningún destino sale del host (`?next=https://evil.com`, `/s//evil.com`, `/s/%2F%2Fevil.com`, `/ab/s/x`, `/s/%ZZ`, `/es/s/https:%2F%2Fevil.com`) |

El filtro `foreign` también agarra `__tests__/features/cash-registers/close-foreign-cash-shift-dialog.test.tsx`: por eso el test nuevo se corre por ruta completa (`bun test __tests__/features/subdomain/get-foreign-store-redirect-path.test.ts`).

## Prueba manual (Arturo; servidor en `localhost:3000`)
1. **Con idioma:** `http://lo-de-mauri.localhost:3000/en/s/test` termina en `http://lo-de-mauri.localhost:3000/en` (la tienda lo-de-mauri en inglés). Con `?x=1` al final, la dirección final no lleva `?x=1`.
2. **Sin idioma:** `http://lo-de-mauri.localhost:3000/s/test` termina en `/es` de lo-de-mauri.
3. **Tienda propia:** `http://lo-de-mauri.localhost:3000/en/s/lo-de-mauri` no redirige; se queda y anda.
4. **Menú de cuenta con sesión en lo-de-mauri:** en `http://lo-de-mauri.localhost:3000/es`, Mis pedidos, Perfil y Cerrar sesión andan (cerrar vuelve a la tienda, sin saltar a la raíz ni a otra tienda). Repetir en el menú móvil.
5. **Modo ruta:** `http://localhost:3000/es/s/test` sirve la tienda `test` sin redirigir.
6. **Extra:** en `http://lo-de-mauri.localhost:3000/es`, navegar productos y carrito: ninguna redirección rara.
