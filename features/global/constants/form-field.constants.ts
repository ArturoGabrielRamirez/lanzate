/**
 * Corner radius of every global form field (InputField, its textarea variant,
 * SelectField, NumberField), so they all read as the same control.
 *
 * Each field puts it before its `className`, without `!`: `cn` keeps the last
 * radius class, so a `className` can replace it. The only consumer that does is
 * the public storefront's StorefrontInputField (`rounded-md`, its own design);
 * admin screens should not. Covered by field-radius.test.tsx.
 */
export const FIELD_RADIUS_CLASSNAME = 'rounded-[4px]'

/**
 * Height of every single-line global form field (InputField's input variant,
 * SelectField, NumberField): 36px, the same as `Button size="lg"` / `"icon-lg"`.
 * A row of controls (a filter bar, a toolbar) uses only those sizes, so the
 * search box, the selects and the buttons line up. Textareas grow instead.
 */
export const FIELD_HEIGHT_CLASSNAME = 'h-9'

/**
 * Radius of the options menu of SelectField / OptionSelect: the same 4px as the control that opens it
 * (the base menus are `rounded-md`, 8px). Its items go 2px, the radius left inside the menu's 4px padding.
 */
export const FIELD_MENU_ITEM_RADIUS_CLASSNAME = 'rounded-[2px]'

/**
 * Background of a field that sits on a translucent card instead of the page (the landing's contact
 * forms): `variant="surface"` of InputField and SelectField. One value here, not a class repeated
 * in every field.
 */
export const FIELD_SURFACE_CLASSNAME = 'dark:bg-input! bg-card/75'
