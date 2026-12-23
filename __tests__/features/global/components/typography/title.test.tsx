/**
 * Title
 *
 * `display` is the page title of a public or standalone screen: always an h1, big and balanced.
 * The other sizes are heading levels h2 to h5; `as` turns one of them into the page's h1.
 */

import { afterEach, describe, expect, it } from 'bun:test'

import { cleanup, render, screen } from '@/__tests__/helpers/render-with-intl'
import { Title } from '@/features/global/components/typography/title/title'

afterEach(() => {
  cleanup()
})

describe('Title', () => {
  it('display renders an h1 with the big balanced style', () => {
    render(<Title size="display">Ingresar</Title>)

    const heading = screen.getByRole('heading', { level: 1, name: 'Ingresar' })
    expect(heading.className).toContain('text-3xl')
    expect(heading.className).toContain('md:text-4xl')
    expect(heading.className).toContain('text-balance')
    expect(heading.className).not.toContain('border-b')
  })

  it('keeps its heading level by size', () => {
    render(
      <>
        <Title size="lg">Uno</Title>
        <Title size="md">Dos</Title>
        <Title size="sm">Tres</Title>
        <Title size="xs">Cuatro</Title>
      </>,
    )

    expect(screen.getByRole('heading', { level: 2, name: 'Uno' })).toBeTruthy()
    expect(screen.getByRole('heading', { level: 3, name: 'Dos' })).toBeTruthy()
    expect(screen.getByRole('heading', { level: 4, name: 'Tres' })).toBeTruthy()
    expect(screen.getByRole('heading', { level: 5, name: 'Cuatro' })).toBeTruthy()
  })

  it('as="h1" makes a size the page title without changing its look', () => {
    render(<Title as="h1" size="sm">Usuario no encontrado</Title>)

    const heading = screen.getByRole('heading', { level: 1, name: 'Usuario no encontrado' })
    expect(heading.className).toContain('text-xl')
  })

  it.each(['lg', 'md', 'sm', 'xs'] as const)('size %s has no bottom border, padding or margin of its own', (size) => {
    render(<Title size={size}>Titulo</Title>)

    const classes = screen.getByRole('heading', { name: 'Titulo' }).className.split(/\s+/)
    expect(classes).not.toContain('border-b')
    expect(classes).not.toContain('pb-2')
    expect(classes).not.toContain('mb-1')
  })
})
