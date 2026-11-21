/**
 * Corner radius of every global form field (InputField, its textarea variant,
 * SelectField, NumberField), so they all read as the same control.
 *
 * Each field puts it before its `className`, without `!`: `cn` keeps the last
 * radius class, so a screen that truly needs another radius (the public
 * storefront's StorefrontInputField) can still pass its own.
 */
export const FIELD_RADIUS_CLASSNAME = 'rounded-xs'
