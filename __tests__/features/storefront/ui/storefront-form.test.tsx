/**
 * StorefrontForm Tests
 *
 * Verifies the store's form wrapper keeps the behavior of the app's global Form (validation before
 * sending, the action and its result callbacks, the loading state, reset) and that its submit
 * button is the store's own button.
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';
import { useFormContext, type Resolver } from 'react-hook-form';

// sonner's toast.promise is replaced by a deterministic version that runs the callbacks.
const toasts: string[] = [];
mock.module('sonner', () => ({
  toast: {
    promise: (promise: Promise<unknown>, options: { success: (r: unknown) => string; error: (e: Error) => string }) => {
      promise.then((r) => toasts.push(`ok:${options.success(r)}`)).catch((e: Error) => toasts.push(`error:${options.error(e)}`));
    },
    success: () => {},
    error: () => {},
  },
}));

import { cleanup, fireEvent, render, screen, waitFor } from '@/__tests__/helpers/render-with-intl';
import { StorefrontForm } from '@/features/storefront/components/ui/storefront-form';
import { STOREFRONT_PRIMARY_COLOR } from '@/features/storefront/constants/storefront-ui.constants';

type Values = { name: string };

const calls: Values[] = [];
let response: { hasError: boolean; message: string; payload: unknown } = { hasError: false, message: 'saved', payload: null };
let hold: Promise<void> | null = null;

async function action(values: Values) {
  calls.push(values);
  if (hold) await hold;
  return response;
}

// A resolver that only asks for the name (typed loosely: it is a test double)
const requireName = (async (values: Values) =>
  values.name
    ? { values, errors: {} }
    : { values: {}, errors: { name: { type: 'required', message: 'Name is required' } } }) as unknown as Resolver<Values>;

function NameField() {
  const { register } = useFormContext<Values>();
  return <input aria-label="Name" {...register('name')} />;
}

function setup(props: Partial<React.ComponentProps<typeof StorefrontForm<Values>>> = {}) {
  return render(
    <StorefrontForm<Values>
      defaultValues={{ name: '' }}
      formAction={action}
      contentButton="Send"
      resolver={requireName}
      {...props}
    >
      <NameField />
    </StorefrontForm>,
  );
}

beforeEach(() => {
  calls.length = 0;
  toasts.length = 0;
  hold = null;
  response = { hasError: false, message: 'saved', payload: null };
});
afterEach(cleanup);

describe('StorefrontForm', () => {
  it('renders its fields and the store submit button', () => {
    setup();

    const button = screen.getByRole('button', { name: 'Send' });
    expect(screen.getByLabelText('Name')).toBeTruthy();
    expect(button.getAttribute('type')).toBe('submit');
    expect(button.getAttribute('data-slot')).toBe('storefront-button');
    expect(button.style.backgroundColor).toBe(STOREFRONT_PRIMARY_COLOR);
  });

  it('sends the values to the action', async () => {
    setup();

    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Ana' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));

    await waitFor(() => expect(calls).toEqual([{ name: 'Ana' }]));
  });

  it('does not send an invalid form', async () => {
    setup();

    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(calls).toHaveLength(0);
  });

  it('disables the button while a field has an error', async () => {
    setup();

    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Ana' } });
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: '' } });

    await waitFor(() => expect((screen.getByRole('button', { name: 'Send' }) as HTMLButtonElement).disabled).toBe(true));
  });

  it('calls onSuccess and shows the result when the action works', async () => {
    let ok = 0;
    setup({ onSuccess: () => (ok += 1) });

    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Ana' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));

    await waitFor(() => expect(ok).toBe(1));
    expect(toasts[0]).toStartWith('ok:');
  });

  it('calls onError, not onSuccess, when the action answers with an error', async () => {
    response = { hasError: true, message: 'Not allowed', payload: null };
    let ok = 0;
    let failed = 0;
    setup({ onSuccess: () => (ok += 1), onError: () => (failed += 1) });

    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Ana' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));

    await waitFor(() => expect(failed).toBe(1));
    expect(ok).toBe(0);
    expect(toasts[0]).toStartWith('error:');
  });

  it('shows the loading state while the action is in flight', async () => {
    let release: () => void = () => {};
    hold = new Promise<void>((resolve) => (release = resolve));
    setup();

    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Ana' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));

    await waitFor(() => expect(screen.getByRole('button', { name: 'Cargando...' })).toBeTruthy());
    const loading = screen.getByRole('button', { name: 'Cargando...' }) as HTMLButtonElement;
    expect(loading.disabled).toBe(true);
    expect(loading.getAttribute('aria-busy')).toBe('true');

    release();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Send' })).toBeTruthy());
  });

  it('clears the fields after a success when asked', async () => {
    setup({ resetOnSuccess: true });

    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Ana' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));

    await waitFor(() => expect((screen.getByLabelText('Name') as HTMLInputElement).value).toBe(''));
  });

  it('can leave out the submit button', () => {
    setup({ submitButton: false });

    expect(screen.queryByRole('button')).toBeNull();
  });

  it('disables the whole form when disabled', () => {
    setup({ disabled: true });

    expect((screen.getByRole('button', { name: 'Send' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('applies submitButtonClassName to the button', () => {
    setup({ submitButtonClassName: 'w-full' });

    expect(screen.getByRole('button', { name: 'Send' }).className).toContain('w-full');
  });
});
