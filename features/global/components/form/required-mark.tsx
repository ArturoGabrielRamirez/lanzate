/**
 * Asterisk shown after the label of a required field.
 * One place for the three global fields (`InputField`, `SelectField`, `NumberField`) so the color
 * comes from the `destructive` token and not from a palette class.
 */
export function RequiredMark() {
  return <span className="ml-0.5 text-destructive">*</span>;
}
