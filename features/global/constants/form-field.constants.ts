/**
 * Corner radius of every global form field (InputField, its textarea variant,
 * SelectField, NumberField), so they all read as the same control.
 *
 * Each field puts it before its `className`, without `!`: `cn` keeps the last
 * radius class, so a screen that truly needs another radius (the public
 * storefront's StorefrontInputField) can still pass its own.
 */
export const FIELD_RADIUS_CLASSNAME = 'rounded-[4px]'

/**
 * Height of every single-line global form field (InputField's input variant,
 * SelectField, NumberField): 36px, the same as `Button size="lg"` / `"icon-lg"`.
 * A row of controls (a filter bar, a toolbar) uses only those sizes, so the
 * search box, the selects and the buttons line up. Textareas grow instead.
 */
export const FIELD_HEIGHT_CLASSNAME = 'h-9'
