/**
 * Global Tabs
 *
 * Same API as the base tabs; the list and the triggers come with the app's look (underline of the
 * active tab), so a screen passes no classes.
 */

import { afterEach, describe, expect, it } from 'bun:test'

import { cleanup, render, screen } from '@/__tests__/helpers/render-with-intl'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/features/global/components/tabs/tabs'

// Radix tabs animate the content with requestAnimationFrame / cancelAnimationFrame, which this test environment lacks
globalThis.requestAnimationFrame ??= ((callback: FrameRequestCallback) => setTimeout(() => callback(0), 0) as unknown as number) as typeof requestAnimationFrame
globalThis.cancelAnimationFrame ??= ((handle: number) => clearTimeout(handle)) as typeof cancelAnimationFrame

afterEach(() => {
  cleanup()
})

describe('Tabs', () => {
  it('shows the content of the selected tab and the underline classes on the triggers', () => {
    render(
      <Tabs defaultValue="one">
        <TabsList>
          <TabsTrigger value="one">Uno</TabsTrigger>
          <TabsTrigger value="two">Dos</TabsTrigger>
        </TabsList>
        <TabsContent value="one">Contenido uno</TabsContent>
        <TabsContent value="two">Contenido dos</TabsContent>
      </Tabs>,
    )

    expect(screen.getByText('Contenido uno')).toBeTruthy()
    expect(screen.queryByText('Contenido dos')).toBeNull()

    const trigger = screen.getByRole('tab', { name: 'Uno' })
    expect(trigger.getAttribute('aria-selected')).toBe('true')
    expect(trigger.className).toContain('border-b-2')
    expect(trigger.className).toContain('data-[state=active]:border-primary')
  })

  it('lets a screen add its own class without losing the look', () => {
    render(
      <Tabs defaultValue="one">
        <TabsList className="mt-2">
          <TabsTrigger value="one">Uno</TabsTrigger>
        </TabsList>
      </Tabs>,
    )

    expect(screen.getByRole('tablist').className).toContain('border-b')
    expect(screen.getByRole('tablist').className).toContain('mt-2')
  })
})
