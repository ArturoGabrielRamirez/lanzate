/**
 * Store Login Context Banner Tests
 *
 * Logo and name of the store the person signs in for. Only what has logic:
 * the name as plain text, the initial when there is no logo, and the crop that
 * is dropped when it does not have the crop shape.
 */

import { afterEach, describe, expect, it } from 'bun:test'

import { cleanup, render, screen } from '@/__tests__/helpers/render-with-intl'
import { StoreLoginContextBanner } from '@/features/auth/components/store-login-context-banner'

afterEach(cleanup)

const LABEL = 'Iniciás sesión para Tienda de prueba'

describe('StoreLoginContextBanner', () => {
  it('shows the label with the store name', () => {
    render(<StoreLoginContextBanner context={{ name: 'Tienda de prueba', logoUrl: null, logoCrop: null }} label={LABEL} />)
    expect(screen.getByText(LABEL)).toBeTruthy()
  })

  it('shows the logo (img with the store name as alt) when there is one', () => {
    // An .svg goes through a plain <img>, so no image loader is needed in the test
    const { container } = render(
      <StoreLoginContextBanner context={{ name: 'Tienda de prueba', logoUrl: 'https://cdn.example/logo.svg', logoCrop: null }} label={LABEL} />,
    )
    const img = container.querySelector('img')
    expect(img).not.toBeNull()
    expect(img?.getAttribute('alt')).toBe('Tienda de prueba')
    expect(img?.getAttribute('src')).toBe('https://cdn.example/logo.svg')
  })

  it('without a logo shows the initial of the name in upper case', () => {
    const { container } = render(<StoreLoginContextBanner context={{ name: 'lo de mauri', logoUrl: null, logoCrop: null }} label="x" />)
    expect(container.querySelector('img')).toBeNull()
    expect(screen.getByText('L')).toBeTruthy()
  })

  it('an empty name falls back to "?"', () => {
    render(<StoreLoginContextBanner context={{ name: '', logoUrl: null, logoCrop: null }} label="x" />)
    expect(screen.getByText('?')).toBeTruthy()
  })

  it('a name with <b> is shown as text, never as HTML', () => {
    const name = '<b>Hola</b> tienda'
    const { container } = render(
      <StoreLoginContextBanner context={{ name, logoUrl: null, logoCrop: null }} label={`Iniciás sesión para ${name}`} />,
    )
    expect(container.querySelector('b')).toBeNull()
    expect(screen.getByText(`Iniciás sesión para ${name}`)).toBeTruthy()
  })

  it('a logoCrop with another shape does not break the render (the logo still shows)', () => {
    const { container } = render(
      <StoreLoginContextBanner
        context={{ name: 'T', logoUrl: 'https://cdn.example/logo.svg', logoCrop: { foo: 'bar' } }}
        label={LABEL}
      />,
    )
    expect(container.querySelector('img')).not.toBeNull()
  })

  it.each([[[1, 2]], ['text'], [42]])('a non-object logoCrop (%p) does not break the render', (logoCrop) => {
    render(<StoreLoginContextBanner context={{ name: 'T', logoUrl: null, logoCrop }} label={LABEL} />)
    expect(screen.getByText(LABEL)).toBeTruthy()
  })

  it('a valid logoCrop is applied to the logo as a style', () => {
    const { container } = render(
      <StoreLoginContextBanner
        context={{ name: 'T', logoUrl: 'https://cdn.example/logo.svg', logoCrop: { x: 10, y: 10, width: 50, height: 50, scale: 2 } }}
        label={LABEL}
      />,
    )
    const img = container.querySelector('img') as HTMLImageElement
    expect(img.getAttribute('style')).toBeTruthy()
  })
})
