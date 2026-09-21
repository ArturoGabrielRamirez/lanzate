# Raw Idea: Pre-Launch Polish Sprint

**Date captured:** 2026-09-20
**Status:** Raw — unprocessed, unmodified description from user

---

## Description

Pre-launch polish sprint with 3 main areas:

### 1. Centralizar formato numérico

Centralizar formato numérico en toda la app (POS, storefront, analytics, cards, facturas) con una sola util `formatCurrency` que respete la convención rioplatense `$ 110.120,00`.

Actualmente hay usos dispersos de `toFixed`, `toLocaleString`, `Intl.NumberFormat` sin coherencia.

### 2. Auditar y corregir español rioplatense (voseo)

Auditar y corregir todo el español de la app para convención rioplatense (voseo): revisar `es.json` completo y textos hardcodeados en componentes buscando imperativos en tuteo ("haz", "despega", "tu", "toma") y reemplazarlos por formas de voseo con tilde ("hacé", "despegá", "vos", "tomá").

### 3. Detectar y migrar texto hardcodeado a i18n

Detectar y migrar texto hardcodeado a i18n: crear un método/script para detectar strings de UI hardcodeados en JSX que deberían estar en `messages/es.json` y migrarlos.
