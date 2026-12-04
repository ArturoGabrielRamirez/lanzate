/**
 * StoreBasicInfoCard (settings reorganization, stage 7)
 *
 * The "Store details" card: initial values, the save button (data-settings-save) only when something
 * changed, validation of an empty name and a too-long description, the successful save (action called
 * with storeId/name/description, button hidden afterwards, success toast) and the server error toast.
 * Texts come from the real es messages; the action and the toasts are mocked.
 */
import { fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';
import { NextIntlClientProvider } from 'next-intl';

type ActionInput = { storeId: string; name: string; description?: string | null };
type ActionResult = { hasError: boolean; message: string; payload: null };

const mockAction = mock(async (_input: ActionInput): Promise<ActionResult> => ({ hasError: false, message: 'ok', payload: null }));
const toastSuccess = mock((_m: string) => {});
const toastError = mock((_m: string) => {});

mock.module('@/features/stores/actions/update-store-basic-info.action', () => ({
  updateStoreBasicInfoAction: mockAction,
}));
mock.module('sonner', () => ({ toast: { success: toastSuccess, error: toastError } }));

import { cleanup, render, screen, waitFor } from '@/__tests__/helpers/render-with-intl';
import { StoreBasicInfoCard } from '@/features/stores/components/settings/general/store-basic-info-card';
import en from '@/messages/en.json';
import es from '@/messages/es.json';

beforeEach(() => {
  mockAction.mockClear();
  toastSuccess.mockClear();
  toastError.mockClear();
  mockAction.mockImplementation(async () => ({ hasError: false, message: 'ok', payload: null }));
});

afterEach(() => cleanup());

function renderCard(initialValues = { name: 'Kiosco', description: 'Vendemos de todo' as string | null }) {
  return render(<StoreBasicInfoCard storeId="store-1" initialValues={initialValues} />);
}

const nameInput = (container: HTMLElement) => container.querySelector('input[name="name"]') as HTMLInputElement;
const descriptionInput = (container: HTMLElement) => container.querySelector('textarea[name="description"]') as HTMLTextAreaElement;
const saveButton = (container: HTMLElement) => container.querySelector('[data-settings-save]') as HTMLButtonElement | null;

async function typeName(container: HTMLElement, value: string) {
  const input = nameInput(container);
  await userEvent.clear(input);
  if (value) await userEvent.type(input, value);
}

describe('StoreBasicInfoCard - initial state', () => {
  it('shows the title, the description and the initial values', () => {
    const { container } = renderCard();
    expect(container.textContent).toContain(es.store.settings.general.basicInfo.title);
    expect(container.textContent).toContain(es.store.settings.general.basicInfo.description);
    expect(nameInput(container).value).toBe('Kiosco');
    expect(descriptionInput(container).value).toBe('Vendemos de todo');
  });

  it('a null description starts as an empty textarea', () => {
    const { container } = renderCard({ name: 'Kiosco', description: null });
    expect(descriptionInput(container).value).toBe('');
  });

  it('there is no subdomain field', () => {
    const { container } = renderCard();
    expect(container.querySelector('[name="subdomain"]')).toBeNull();
  });

  it('has no save button until something changes', () => {
    const { container } = renderCard();
    expect(saveButton(container)).toBeNull();
  });
});

describe('StoreBasicInfoCard - save button', () => {
  it('appears (with data-settings-save) when the name changes', async () => {
    const { container } = renderCard();
    await userEvent.type(nameInput(container), ' 2');
    await waitFor(() => expect(saveButton(container)).not.toBeNull());
    expect(saveButton(container)!.textContent).toContain(es.store.settings.general.basicInfo.save);
  });

  it('appears when the description changes', async () => {
    const { container } = renderCard();
    await userEvent.type(descriptionInput(container), ' mas');
    await waitFor(() => expect(saveButton(container)).not.toBeNull());
  });

  it('goes away when the change is undone', async () => {
    const { container } = renderCard();
    await userEvent.type(nameInput(container), 'X');
    await waitFor(() => expect(saveButton(container)).not.toBeNull());
    await userEvent.type(nameInput(container), '{Backspace}');
    await waitFor(() => expect(saveButton(container)).toBeNull());
  });

  it('does not appear for a change that is only surrounding spaces', async () => {
    const { container } = renderCard();
    await userEvent.type(nameInput(container), '   ');
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(saveButton(container)).toBeNull();
  });
});

describe('StoreBasicInfoCard - validation', () => {
  it('an empty name shows the required error and does not call the action', async () => {
    const { container } = renderCard();
    await typeName(container, '');
    await waitFor(() => expect(container.textContent).toContain(es.validation.store.name.required));

    const button = saveButton(container);
    if (button) await userEvent.click(button);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(mockAction).not.toHaveBeenCalled();
  });

  it('a description over 500 characters shows the error and does not call the action', async () => {
    const { container } = renderCard();
    fireEvent.change(descriptionInput(container), { target: { value: 'b'.repeat(501) } });
    await waitFor(() => expect(container.textContent).toContain(es.validation.store.description.max));

    const button = saveButton(container);
    if (button) await userEvent.click(button);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(mockAction).not.toHaveBeenCalled();
  });

  it('limits what can be typed with maxLength 100 and 500', () => {
    const { container } = renderCard();
    expect(nameInput(container).maxLength).toBe(100);
    expect(descriptionInput(container).maxLength).toBe(500);
  });
});

describe('StoreBasicInfoCard - saving', () => {
  it('calls the action with storeId, name and description, shows the success toast and hides the button', async () => {
    const { container } = renderCard();
    await typeName(container, 'Kiosco Nuevo');
    await waitFor(() => expect(saveButton(container)).not.toBeNull());

    await userEvent.click(saveButton(container)!);

    await waitFor(() => expect(mockAction).toHaveBeenCalledTimes(1));
    expect(mockAction.mock.calls[0]![0]).toEqual({ storeId: 'store-1', name: 'Kiosco Nuevo', description: 'Vendemos de todo' });
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith(es.store.settings.general.basicInfo.saveSuccess));
    await waitFor(() => expect(saveButton(container)).toBeNull());
    expect(toastError).not.toHaveBeenCalled();
    expect(nameInput(container).value).toBe('Kiosco Nuevo');
  });

  it('sends the trimmed values', async () => {
    const { container } = renderCard();
    await typeName(container, '  Con espacios  ');
    await waitFor(() => expect(saveButton(container)).not.toBeNull());
    await userEvent.click(saveButton(container)!);

    await waitFor(() => expect(mockAction).toHaveBeenCalledTimes(1));
    expect(mockAction.mock.calls[0]![0].name).toBe('Con espacios');
  });

  it('clearing the description sends an empty description', async () => {
    const { container } = renderCard();
    await userEvent.clear(descriptionInput(container));
    await waitFor(() => expect(saveButton(container)).not.toBeNull());
    await userEvent.click(saveButton(container)!);

    await waitFor(() => expect(mockAction).toHaveBeenCalledTimes(1));
    expect(mockAction.mock.calls[0]![0]).toEqual({ storeId: 'store-1', name: 'Kiosco', description: '' });
    await waitFor(() => expect(saveButton(container)).toBeNull());
  });

  it('after a save, a new change makes the button appear again and compares against the saved value', async () => {
    const { container } = renderCard();
    await typeName(container, 'Primero');
    await waitFor(() => expect(saveButton(container)).not.toBeNull());
    await userEvent.click(saveButton(container)!);
    await waitFor(() => expect(saveButton(container)).toBeNull());

    await userEvent.type(nameInput(container), '!');
    await waitFor(() => expect(saveButton(container)).not.toBeNull());
    await userEvent.type(nameInput(container), '{Backspace}');
    await waitFor(() => expect(saveButton(container)).toBeNull());
  });

  it('a server error shows toast.error with the translated message and keeps the button', async () => {
    mockAction.mockImplementation(async () => ({ hasError: true, message: 'errors.store.noPermission', payload: null }));
    const { container } = renderCard();
    await typeName(container, 'Otro');
    await waitFor(() => expect(saveButton(container)).not.toBeNull());
    await userEvent.click(saveButton(container)!);

    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));
    expect(toastError).toHaveBeenCalledWith(es.errors.store.noPermission);
    expect(toastSuccess).not.toHaveBeenCalled();
    expect(saveButton(container)).not.toBeNull();
    expect(nameInput(container).value).toBe('Otro');
  });

  it('a plain (non-key) server message is shown as is', async () => {
    mockAction.mockImplementation(async () => ({ hasError: true, message: 'boom', payload: null }));
    const { container } = renderCard();
    await typeName(container, 'Otro');
    await waitFor(() => expect(saveButton(container)).not.toBeNull());
    await userEvent.click(saveButton(container)!);

    await waitFor(() => expect(toastError).toHaveBeenCalledWith('boom'));
  });

  it('an empty server message falls back to the card saveError text', async () => {
    mockAction.mockImplementation(async () => ({ hasError: true, message: '', payload: null }));
    const { container } = renderCard();
    await typeName(container, 'Otro');
    await waitFor(() => expect(saveButton(container)).not.toBeNull());
    await userEvent.click(saveButton(container)!);

    await waitFor(() => expect(toastError).toHaveBeenCalledWith(es.store.settings.general.basicInfo.saveError));
  });

  it('the fields are disabled while saving', async () => {
    let release: (value: ActionResult) => void = () => {};
    mockAction.mockImplementation(() => new Promise<ActionResult>((resolve) => (release = resolve)));
    const { container } = renderCard();
    await typeName(container, 'Lento');
    await waitFor(() => expect(saveButton(container)).not.toBeNull());
    await userEvent.click(saveButton(container)!);

    await waitFor(() => expect(nameInput(container).disabled).toBe(true));
    expect(descriptionInput(container).disabled).toBe(true);

    release({ hasError: false, message: 'ok', payload: null });
    await waitFor(() => expect(nameInput(container).disabled).toBe(false));
  });
});

describe('StoreBasicInfoCard - english', () => {
  it('uses the English texts', () => {
    const { container } = render(
      <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
        <StoreBasicInfoCard storeId="store-1" initialValues={{ name: 'Kiosk', description: null }} />
      </NextIntlClientProvider>,
    );
    expect(container.textContent).toContain(en.store.settings.general.basicInfo.title);
    expect(container.textContent).toContain(en.store.settings.general.basicInfo.nameLabel);
    expect(screen.queryByText(es.store.settings.general.basicInfo.title)).toBeNull();
  });
});
