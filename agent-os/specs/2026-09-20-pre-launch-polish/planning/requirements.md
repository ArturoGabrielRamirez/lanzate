# Spec Requirements: Pre-Launch Polish Sprint

## Initial Description

Pre-launch polish sprint with 3 main areas:

**1. Centralizar formato numérico**
Centralizar formato numérico en toda la app (POS, storefront, analytics, cards, facturas) con una sola util `formatCurrency` que respete la convención rioplatense `$ 110.120,00`. Actualmente hay usos dispersos de `toFixed`, `toLocaleString`, `Intl.NumberFormat` sin coherencia.

**2. Auditar y corregir español rioplatense (voseo)**
Auditar y corregir todo el español de la app para convención rioplatense (voseo): revisar `es.json` completo y textos hardcodeados en componentes buscando imperativos en tuteo ("haz", "despega", "tu", "toma") y reemplazarlos por formas de voseo con tilde ("hacé", "despegá", "vos", "tomá").

**3. Detectar y migrar texto hardcodeado a i18n**
Detectar y migrar texto hardcodeado a i18n: crear un método/script para detectar strings de UI hardcodeados en JSX que deberían estar en `messages/es.json` y migrarlos.

---

## Requirements Discussion

### First Round Questions

**Q1:** Should we include a `formatNumber` utility (for non-currency numeric displays — stock counts, percentages, analytics figures) alongside `formatCurrency` in the same pass, since the same files will be touched during the migration?
**Answer:** Include in this sprint. The marginal cost is low since the same files are being touched. First confirm how many `.toLocaleString()` calls exist without `formatCurrency` — if few, do it in the same pass.

**Q2:** When migrating `toFixed(2)` calls to `formatCurrency`, should we also replace `toFixed(2)` usages that feed calculations, API payloads, or form state (not just display)?
**Answer:** Do NOT touch them. Explicit rule for the spec: `formatCurrency`/`formatNumber` are ONLY for values rendered to the user. `toFixed(2)` calls that feed calculations, API payloads, or internal form state stay intact, no exceptions. This must be written as an explicit rule in the spec, not left as something to interpret case by case, to avoid over-cleaning during implementation.

**Q3:** For the voseo audit, should the scope cover only imperative forms ("hacé", "despegá", "tomá") and subject pronouns ("vos" vs "tú"), or also non-imperative second-person verb conjugations ("puedes" → "podés", "quieres" → "querés", "tienes" → "tenés")? And should possessives ("tu tienda") also be flagged?
**Answer:** Focus on imperatives and subject pronouns, AND also expand grep scope to cover non-imperative second-person verb forms ("puedes" → "podés", "quieres" → "querés", "tienes" → "tenés") — they're not imperatives but are tuteo. Possessives ("tu tienda") stay untouched; they're already correct in Rioplatense Spanish.

**Q4:** Are Supabase email templates (welcome, password recovery, order confirmation) in scope for the voseo audit and hardcoded string detection?
**Answer:** They ARE in scope. Priority: first the high-volume transactional templates (welcome, password recovery, purchase/order confirmation). If there are many templates, lower-traffic ones can be deferred to a later sprint — but at minimum the core transactional ones go in this sprint as they're the most visible surface outside the app.

**Q5:** For hardcoded string detection, should the script be (a) a one-time dev script that generates a report for this sprint only, (b) a persistent CI/pre-commit check going forward, or (c) a combination?
**Answer:** Option (a) only: a one-time dev script that generates a report of JSX string literals for this sprint. Option (b) CI/pre-commit check is deferred post-launch (false positives discussion with the team needed for props, testids, etc.). Option (c) only if there is spare time, not required.

**Q6:** If scope must be cut at the last moment, which two tracks take absolute priority?
**Answer:** 1. Numeric formatting (direct impact on user trust — badly formatted prices are near-transactional). 2. Voseo copy (brand identity — an Argentine user immediately notices tuteo in a Rioplatense-positioned app). Hardcoded string detection beyond the one-time report from Q5 is easiest to defer post-launch.

---

### Existing Code to Reference

No similar existing features were explicitly identified by the user. The spec-writer should explore the following areas of the codebase for existing patterns:

- `features/global/utils/` — likely location for any existing `formatCurrency` or number-formatting utilities
- `messages/es.json` — primary i18n source file to audit for tuteo forms
- `features/*/components/` — all JSX files for hardcoded string detection
- Supabase email template files (location to be confirmed during implementation)

---

### Follow-up Questions

No follow-up questions were needed.

---

## Visual Assets

### Files Provided

No visual assets provided.

---

## Requirements Summary

### Functional Requirements

**Track 1 — Centralize Numeric Formatting**
- Audit all numeric display calls across the entire app: POS, storefront, analytics, product cards, invoices/receipts
- Identify every `.toLocaleString()`, `Intl.NumberFormat`, and `toFixed()` call used for UI rendering
- Create or consolidate a single `formatCurrency` utility that formats numbers in Rioplatense convention: `$ 110.120,00` (period as thousands separator, comma as decimal separator, peso sign with space)
- Create a companion `formatNumber` utility for non-currency numeric displays (stock counts, percentages, analytics figures) if the audit finds `.toLocaleString()` calls outside of currency display
- Replace all display-layer numeric formatting calls with the appropriate utility
- EXPLICIT RULE: `formatCurrency` and `formatNumber` are ONLY for values rendered to the user. Any `toFixed(2)` or similar calls that feed calculations, API payloads, database writes, or internal form state must NOT be modified under any circumstances

**Track 2 — Rioplatense Voseo Audit and Correction**
- Audit `messages/es.json` in full for tuteo forms
- Audit all hardcoded strings in JSX components for tuteo forms
- Audit Supabase email templates — at minimum the core transactional set: welcome email, password recovery, and purchase/order confirmation
- Grep scope must cover all of the following tuteo patterns and replace with voseo equivalents:
  - Imperative tuteo forms: "haz" → "hacé", "despega" → "despegá", "toma" → "tomá", "ingresa" → "ingresá", and all similar second-person imperatives without tilde
  - Subject pronoun: "tú" → "vos"
  - Non-imperative second-person verb conjugations: "puedes" → "podés", "quieres" → "querés", "tienes" → "tenés", and all similar present-tense tuteo conjugations
- Possessive "tu" (as in "tu tienda") must NOT be changed — it is already correct in Rioplatense Spanish
- Lower-traffic email templates (beyond the three core transactional ones) may be deferred to a post-launch sprint if there are many templates

**Track 3 — Hardcoded String Detection Script**
- Create a one-time developer script (Node/Bun script) that scans JSX/TSX files and reports string literals that appear to be user-visible UI text and are not wrapped in a translation call
- Script output should be a report (console output or file) listing file path, line number, and the detected string
- The script is for this sprint's use only; it does not need to be wired into CI or pre-commit hooks
- Actual migration of detected strings to `messages/es.json` is in scope if time permits; the detection report itself is the primary deliverable
- CI/pre-commit integration is explicitly out of scope for this sprint (deferred post-launch)

### Reusability Opportunities

- Check `features/global/utils/` for any existing number-formatting helper before creating a new one — consolidate rather than duplicate
- Check if there is an existing `formatCurrency` function anywhere in the codebase before writing a new implementation
- The `messages/es.json` file structure should be used as the canonical reference for i18n key organization when migrating any newly found hardcoded strings

### Scope Boundaries

**In Scope:**
- Audit and migration of all UI-layer numeric formatting calls (`.toLocaleString()`, `Intl.NumberFormat`, `toFixed()` used for display) to `formatCurrency` / `formatNumber`
- Creation of `formatCurrency` utility with Rioplatense convention (`$ 110.120,00`)
- Creation of `formatNumber` utility if audit finds non-currency display formatting calls
- Full voseo audit of `messages/es.json`
- Voseo audit of hardcoded strings in JSX/TSX component files
- Voseo audit of core transactional Supabase email templates (welcome, password recovery, purchase/order confirmation)
- One-time dev script for detecting JSX string literals that should be in i18n
- Migration of detected hardcoded strings to `messages/es.json` (time permitting, after the detection report is generated)

**Out of Scope:**
- Modifying `toFixed(2)` or any numeric call used in calculations, API payloads, database writes, or internal form state — these must not be touched
- Changing possessive "tu" ("tu tienda", "tu cuenta") — correct in Rioplatense, do not modify
- Voseo audit of lower-traffic email templates beyond the three core transactional ones (deferred post-launch)
- CI/pre-commit hook for ongoing hardcoded string detection (deferred post-launch, requires false-positive discussion with team)
- Any new features or non-polish changes

### Technical Considerations

- Numeric formatting utility should be placed in `features/global/utils/` following the project's feature-based organization
- Use Rioplatense number format: `$ 110.120,00` — period as thousands separator, comma as decimal separator, space between peso sign and number
- The `formatCurrency`/`formatNumber` utilities should be pure functions, not classes (project convention: always functions, never classes)
- Detection script should be placed in a `scripts/` directory or similar non-production location
- All imports must use `@/` aliases, not relative paths (ESLint enforced)
- File naming must follow project conventions: kebab-case with appropriate suffix (e.g., `format-currency.util.ts`)
- Priority order if scope must be cut: (1) numeric formatting, (2) voseo copy corrections, (3) hardcoded string migration
