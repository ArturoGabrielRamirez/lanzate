/**
 * ListBanner (the short notice above a list)
 *
 * Covers:
 * - shows the title and the text (children, or the spec's message)
 * - action with href renders a link with the label; action with onClick calls the handler
 * - destructive uses role="alert", the other variants role="status"
 * - the close button only exists with onDismiss, and calls it
 */

import { afterEach, describe, expect, it, mock } from 'bun:test'

import { cleanup, fireEvent, render } from '@/__tests__/helpers/render-with-intl'
import { ListBanner } from '@/features/global/components/list-banner/list-banner'

afterEach(() => {
  cleanup()
})

describe('ListBanner', () => {
  it('shows the title and the children', () => {
    const { getByText } = render(
      <ListBanner variant="info" title="Titulo">
        Texto del aviso
      </ListBanner>,
    )
    expect(getByText('Titulo')).toBeTruthy()
    expect(getByText('Texto del aviso')).toBeTruthy()
  })

  it('renders the message of a spec when there are no children', () => {
    const { getByText } = render(<ListBanner variant="info" message="Desde el spec" />)
    expect(getByText('Desde el spec')).toBeTruthy()
  })

  it('renders a link when the action has an href', () => {
    const { getByRole } = render(
      <ListBanner variant="warning" message="x" action={{ label: 'Ver', href: '/productos' }} />,
    )
    const link = getByRole('link', { name: 'Ver' })
    expect(link.getAttribute('href')).toContain('/productos')
  })

  it('calls the handler when the action has an onClick', () => {
    const onClick = mock()
    const { getByRole } = render(
      <ListBanner variant="warning" message="x" action={{ label: 'Resolver', onClick }} />,
    )
    fireEvent.click(getByRole('button', { name: 'Resolver' }))
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('uses role alert for destructive and role status for the rest', () => {
    const destructive = render(<ListBanner variant="destructive" message="x" />)
    expect(destructive.getByRole('alert')).toBeTruthy()
    cleanup()

    for (const variant of ['info', 'warning', 'success'] as const) {
      const view = render(<ListBanner variant={variant} message="x" />)
      expect(view.getByRole('status')).toBeTruthy()
      expect(view.queryByRole('alert')).toBeNull()
      cleanup()
    }
  })

  it('has no close button without onDismiss, and has one that calls it', () => {
    const without = render(<ListBanner variant="info" message="x" />)
    expect(without.queryByLabelText('Cerrar aviso')).toBeNull()
    cleanup()

    const onDismiss = mock()
    const withDismiss = render(<ListBanner variant="info" message="x" onDismiss={onDismiss} />)
    fireEvent.click(withDismiss.getByLabelText('Cerrar aviso'))
    expect(onDismiss).toHaveBeenCalledTimes(1)
  })
})
