import { type InputType } from "storybook/internal/types";

export function selectControl<T extends readonly string[]>(
  options: T,
): InputType {
  return { control: { type: 'select' }, options: [...options] };
}

export function radioControl<T extends readonly string[]>(
  options: T,
): InputType {
  return { control: { type: 'radio' }, options: [...options] };
}

export const booleanControl: InputType = { control: { type: 'boolean' } };
export const textControl: InputType = { control: { type: 'text' } };
export const numberControl: InputType = { control: { type: 'number' } };
export const objectControl: InputType = { control: { type: 'object' } };

export function rangeControl({
  min,
  max,
  step = 1,
}: {
  min: number;
  max: number;
  step?: number;
}): InputType {
  return { control: { type: 'range', min, max, step } };
}

export function actionControl(actionName: string): InputType {
  return { action: actionName };
}
