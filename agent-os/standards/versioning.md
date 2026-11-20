# Versionado: cuándo y cómo se sube la versión

Lo usamos Arturo y Horacio. La versión vive en `package.json` (campo `version`) y cada subida lleva un tag de git
`vX.Y.Z`. Mientras estemos en `0.x`, el número del medio es el que cuenta.

## 1. Cuándo se hace

- **Después de que el PR esté mergeado en `dev`**, no antes. Quien mergea avisa ("mergeado"), se hace `git pull` en `dev`
  y recién ahí se sube la versión.
- **Un merge que solo toca documentación no lleva bump.**
- El bump es el único commit que se hace directo en `dev`. Todo lo demás va en una rama con su PR.

## 2. Qué número sube

La pregunta que decide: **¿un usuario de la app va a notar algo nuevo?**

| Sube | Cuándo | Ejemplos |
|---|---|---|
| **patch** (`0.107.17` → `0.107.18`) | Fixes, refactors, ajustes de textos, mejoras chicas, cambios de documentación junto con código. También **cada etapa de una funcionalidad grande que sigue detrás de una bandera apagada**, porque nadie la ve todavía. | Arreglar el `NumberField`; cada etapa de cajas mientras `CASH_REGISTERS_RELEASED` es `false` |
| **minor** (`0.107.17` → `0.108.0`, el patch vuelve a `0`) | Una capacidad nueva que los usuarios ven y usan: pantalla o flujo nuevo, permiso nuevo, aviso o mail nuevo que reciben, una importación, un modo nuevo. Y **el día que se enciende para todos una funcionalidad que estaba detrás de una bandera**. | La importación de productos (`0.107.0`); el encendido de cajas en la etapa 20 |
| **major** (`0.x` → `1.0.0`) | Reservado para el lanzamiento. | |

- Ante la duda entre patch y minor, **se pregunta** en el PR; no se decide a ojo.
- Una rama que mezcla un fix y algo visible sube como minor.
- No se renumera lo ya publicado: la regla vale desde que se escribió.

## 3. Cómo se hace

1. `git checkout dev && git pull --ff-only` y `git fetch --tags`.
2. **Leer la versión actual de `package.json` después del pull** y subir desde ahí. Hay dos personas haciendo bumps, así
   que el número que uno esperaba puede haber cambiado mientras tanto.
3. Comprobar que el tag nuevo no existe: `git ls-remote --tags origin vX.Y.Z` tiene que dar vacío.
4. Cambiar solo `package.json`. (El `version` de `package-lock.json` quedó viejo desde `v0.105.79` y no se actualiza; el
   lockfile real es `bun.lock`.)
5. Commit: `<tipo>: bump version to vX.Y.Z — <rama> merged (<contexto opcional>)`, con `<tipo>` = `feature`, `fix` o
   `refactor` (nunca `chore`), según lo que traía la rama.
6. `git tag vX.Y.Z`, y `git push origin dev` más `git push origin vX.Y.Z`.

## 4. Quién propone el número

Quien prepara el PR escribe en la descripción una línea **"Bump propuesto: patch (o minor) — motivo"**. Quien mergea la
confirma o la cambia. Así el número se decide mirando el PR y no después.

## 5. Cómo hubiera quedado esta regla en el historial reciente (solo como guía)

- `v0.106.0` (cajas etapas 1 y 2) y `v0.107.0` (R-17) fueron minor y siguen valiendo.
- Las etapas 3 a 18 de cajas fueron patch (`v0.107.3` a `v0.107.16`): coincide con la regla, porque la bandera estaba apagada.
- La etapa 20 (encendido de cajas para todas las tiendas) es un **minor**.
- Un fix como `v0.107.10` (los `dbtests` viejos) es patch.
