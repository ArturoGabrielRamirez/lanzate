/**
 * SavedDataBanner Tests (offline stage 4, spec 4.6)
 *
 * The strip "Datos guardados · actualizado hace X": the title, the age of the oldest saved part ("actualizado hace ..."
 * in the active language), the "Actualizar" action only when the caller passes one, and its click.
 */

import { afterEach, describe, expect, it, mock } from 'bun:test'
import { NextIntlClientProvider } from 'next-intl'

import { cleanup, fireEvent, render } from '@/__tests__/helpers/render-with-intl'
import { SavedDataBanner } from '@/features/offline/components/saved-data-banner'
import en from '@/messages/en.json'
import es from '@/messages/es.json'

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60 * 1000).toISOString()

afterEach(cleanup)

describe('SavedDataBanner (es)', () => {
  it('shows the title and "Actualizado hace ..." from the saved date', () => {
    const view = render(<SavedDataBanner savedAt={minutesAgo(5)} />)

    expect(view.getByText(es.offline.saved.title)).toBeTruthy()
    expect(view.getByText('Actualizado hace 5 minutos')).toBeTruthy()
  })

  it('a copy that is days old says so', () => {
    const view = render(<SavedDataBanner savedAt={minutesAgo(3 * 24 * 60)} />)

    expect(view.getByText('Actualizado hace 3 días')).toBeTruthy()
  })

  it('is a status notice (not an alert)', () => {
    const view = render(<SavedDataBanner savedAt={minutesAgo(1)} />)

    expect(view.getByRole('status')).toBeTruthy()
    expect(view.queryByRole('alert')).toBeNull()
  })

  it('no refresh action when the caller passes none', () => {
    const view = render(<SavedDataBanner savedAt={minutesAgo(1)} />)

    expect(view.queryByRole('button')).toBeNull()
  })

  it('with `onRefresh` it shows "Actualizar" and calls it on click', () => {
    const onRefresh = mock(() => {})
    const view = render(<SavedDataBanner savedAt={minutesAgo(1)} onRefresh={onRefresh} />)

    fireEvent.click(view.getByRole('button', { name: es.offline.saved.refresh }))

    expect(onRefresh).toHaveBeenCalledTimes(1)
  })
})

describe('SavedDataBanner (en)', () => {
  function renderEn(ui: React.ReactElement) {
    return render(
      <NextIntlClientProvider locale="en" messages={en} timeZone="America/Argentina/Buenos_Aires">
        {ui}
      </NextIntlClientProvider>,
    )
  }

  it('shows "Saved data" and "Updated ... ago" in English', () => {
    const view = renderEn(<SavedDataBanner savedAt={minutesAgo(5)} />)

    expect(view.getByText('Saved data')).toBeTruthy()
    expect(view.getByText('Updated 5 minutes ago')).toBeTruthy()
  })

  it('the refresh action reads "Refresh"', () => {
    const onRefresh = mock(() => {})
    const view = renderEn(<SavedDataBanner savedAt={minutesAgo(1)} onRefresh={onRefresh} />)

    fireEvent.click(view.getByRole('button', { name: 'Refresh' }))

    expect(onRefresh).toHaveBeenCalledTimes(1)
  })
})

describe('SavedDataBanner variant="copy" (offline stage 6)', () => {
  function renderEn(ui: React.ReactElement) {
    return render(
      <NextIntlClientProvider locale="en" messages={en} timeZone="America/Argentina/Buenos_Aires">
        {ui}
      </NextIntlClientProvider>,
    )
  }

  it('es: copy title and "Actualizado hace X" from the saved date', () => {
    const view = render(<SavedDataBanner variant="copy" savedAt={minutesAgo(5)} />)

    expect(view.getByText(es.offline.saved.copyTitle)).toBeTruthy()
    expect(view.queryByText(es.offline.saved.title)).toBeNull()
    // Without readOnly (there is a connection) the description invites to refresh.
    expect(view.getByText(`Actualizado hace 5 minutos · ${es.offline.saved.backOnline}`)).toBeTruthy()
    expect(view.queryByText(/Solo lectura/)).toBeNull()
  })

  it('en: with a connection the description says "Updated ... ago" and "You are back online"', () => {
    const view = renderEn(<SavedDataBanner variant="copy" savedAt={minutesAgo(5)} />)

    expect(view.getByText(`Updated 5 minutes ago · ${en.offline.saved.backOnline}`)).toBeTruthy()
    expect(view.queryByText(/Read only/)).toBeNull()
  })

  it('es: read only adds "Solo lectura" to the age line', () => {
    const view = render(<SavedDataBanner variant="copy" savedAt={minutesAgo(5)} readOnly />)

    expect(view.getByText(`Actualizado hace 5 minutos · ${es.offline.saved.readOnly}`)).toBeTruthy()
  })

  it('"readOnly" does nothing in the default (data) variant', () => {
    const view = render(<SavedDataBanner savedAt={minutesAgo(5)} readOnly />)

    expect(view.getByText(es.offline.saved.title)).toBeTruthy()
    expect(view.getByText('Actualizado hace 5 minutos')).toBeTruthy()
  })

  it('es: "Actualizar" only with onRefresh, and it is called on click', () => {
    const onRefresh = mock(() => {})
    const without = render(<SavedDataBanner variant="copy" savedAt={minutesAgo(1)} />)

    expect(without.queryByRole('button')).toBeNull()
    cleanup()

    const view = render(<SavedDataBanner variant="copy" savedAt={minutesAgo(1)} onRefresh={onRefresh} />)

    fireEvent.click(view.getByRole('button', { name: es.offline.saved.refresh }))
    expect(onRefresh).toHaveBeenCalledTimes(1)
  })

  it('en: "You are viewing a saved copy" and "Updated ... ago", with read only', () => {
    const view = renderEn(<SavedDataBanner variant="copy" savedAt={minutesAgo(5)} readOnly />)

    expect(view.getByText(en.offline.saved.copyTitle)).toBeTruthy()
    expect(view.getByText(`Updated 5 minutes ago · ${en.offline.saved.readOnly}`)).toBeTruthy()
  })

  it('en and es have the same offline.saved keys, all non-empty', () => {
    expect(Object.keys(en.offline.saved).sort()).toEqual(Object.keys(es.offline.saved).sort())
    for (const value of Object.values(en.offline.saved)) expect(value.trim().length).toBeGreaterThan(0)
  })
})
