# Bugfix Requirements Document

## Introduction

The product table filtering system incorrectly displays filter indicators on initial page load, showing "1 filtro activo", "filtrado" text, and "x limpiar" button even when no filters have been applied by the user. This creates confusion as users cannot identify what filter is supposedly active. The bug stems from incorrect default value comparison in the active filters calculation logic.

## Bug Analysis

### Current Behavior (Defect)

1.1 WHEN a user first visits the products page THEN the system displays "1 filtro activo" badge even though no filters have been applied

1.2 WHEN no user interaction with filters has occurred THEN the system shows ". filtrado" text indicating filtered state

1.3 WHEN no filters are actually active THEN the system displays "x limpiar" (clear) button suggesting there are filters to clear

1.4 WHEN the sort parameter equals the default value 'createdAt' THEN the system incorrectly counts it as an active filter due to comparison with 'createdAt-desc'

### Expected Behavior (Correct)

2.1 WHEN a user first visits the products page THEN the system SHALL NOT display any filter indicators until filters are actually applied

2.2 WHEN no user interaction with filters has occurred THEN the system SHALL show "Total" status instead of "Filtrado" text

2.3 WHEN no filters are actually active THEN the system SHALL NOT display the clear button

2.4 WHEN the sort parameter equals the default value 'createdAt' THEN the system SHALL NOT count it as an active filter

2.5 WHEN filters are actually applied THEN the system SHALL integrate the clear button (X) directly into the filter count badge instead of showing it as a separate button

2.6 WHEN displaying filter indicators THEN the system SHALL NOT show the ". filtrado" text as it will be removed from the UI

### Unchanged Behavior (Regression Prevention)

3.1 WHEN users apply search filters THEN the system SHALL CONTINUE TO show the correct count of active filters

3.2 WHEN users apply status filters THEN the system SHALL CONTINUE TO show the correct count of active filters

3.3 WHEN users apply sort filters different from default THEN the system SHALL CONTINUE TO show the correct count of active filters

3.4 WHEN users clear all filters THEN the system SHALL CONTINUE TO reset all filter states to their default values

3.5 WHEN the filter count badge is displayed THEN the system SHALL CONTINUE TO show the correct number and pluralization (1 filtro activo vs N filtros activos)