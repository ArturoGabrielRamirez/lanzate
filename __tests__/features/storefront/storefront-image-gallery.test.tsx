/**
 * StorefrontImageGallery Tests
 *
 * Verifies the public product page's gallery: the empty state, the main image and its
 * thumbnails, the navigation (arrows, thumbnails and keyboard), the zoom and the store's theme on
 * the selected thumbnail. next/image is replaced by a plain <img> (it needs the app's config).
 */

import { describe, expect, it, mock } from 'bun:test';

mock.module('next/image', () => ({
  default: ({ src, alt, className }: { src: string; alt: string; className?: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} className={className} />
  ),
}));

import { fireEvent, render, screen } from '@/__tests__/helpers/render-with-intl';
import { StorefrontImageGallery } from '@/features/storefront/components/storefront-image-gallery';
import { STOREFRONT_PRIMARY_COLOR } from '@/features/storefront/constants/storefront-ui.constants';

import type { ProductImage } from '@prisma/client';

function image(index: number): ProductImage {
  return {
    id: `img-${index}`,
    url: `https://cdn.example.com/${index}.jpg`,
    altText: `Photo ${index}`,
    cropX: null,
    cropY: null,
    cropWidth: null,
    cropHeight: null,
    cropScale: null,
  } as unknown as ProductImage;
}

const THREE = [image(1), image(2), image(3)];

function mainImage() {
  return screen.getByRole('button', { name: /Ver imagen ampliada de Lamp/ }).querySelector('img') as HTMLImageElement;
}

describe('StorefrontImageGallery', () => {
  it('shows the empty state without images', () => {
    render(<StorefrontImageGallery images={[]} productName="Lamp" />);

    expect(screen.getByText('Todavía no hay imágenes')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('shows the first image and one thumbnail per image', () => {
    render(<StorefrontImageGallery images={THREE} productName="Lamp" />);

    expect(mainImage().alt).toBe('Photo 1');
    expect(screen.getAllByRole('button', { name: /Ver imagen \d de Lamp/ })).toHaveLength(3);
  });

  it('has neither arrows nor thumbnails with a single image', () => {
    render(<StorefrontImageGallery images={[image(1)]} productName="Lamp" />);

    expect(screen.queryByRole('button', { name: 'Siguiente imagen' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Ver imagen \d de Lamp/ })).toBeNull();
  });

  it('moves with the arrows and wraps around', () => {
    render(<StorefrontImageGallery images={THREE} productName="Lamp" />);

    fireEvent.click(screen.getByRole('button', { name: 'Siguiente imagen' }));
    expect(mainImage().alt).toBe('Photo 2');

    fireEvent.click(screen.getByRole('button', { name: 'Imagen anterior' }));
    fireEvent.click(screen.getByRole('button', { name: 'Imagen anterior' }));
    expect(mainImage().alt).toBe('Photo 3');
  });

  it('selects an image from its thumbnail', () => {
    render(<StorefrontImageGallery images={THREE} productName="Lamp" />);

    fireEvent.click(screen.getByRole('button', { name: 'Ver imagen 3 de Lamp' }));

    expect(mainImage().alt).toBe('Photo 3');
    expect(screen.getByRole('button', { name: 'Ver imagen 3 de Lamp' }).getAttribute('aria-current')).toBe('true');
    expect(screen.getByRole('button', { name: 'Ver imagen 1 de Lamp' }).getAttribute('aria-current')).toBe('false');
  });

  it('moves with the arrow keys', () => {
    const { container } = render(<StorefrontImageGallery images={THREE} productName="Lamp" />);

    fireEvent.keyDown(container.firstElementChild as HTMLElement, { key: 'ArrowRight' });

    expect(mainImage().alt).toBe('Photo 2');
  });

  it('paints the selected thumbnail with the store primary color', () => {
    render(<StorefrontImageGallery images={THREE} productName="Lamp" />);

    expect(screen.getByRole('button', { name: 'Ver imagen 1 de Lamp' }).style.borderColor).toBe(STOREFRONT_PRIMARY_COLOR);
    expect(screen.getByRole('button', { name: 'Ver imagen 2 de Lamp' }).style.borderColor).toBe('');
  });

  it('zooms the image and closes with the button or with Escape', () => {
    const { container } = render(<StorefrontImageGallery images={THREE} productName="Lamp" />);

    fireEvent.click(screen.getByRole('button', { name: /Ver imagen ampliada de Lamp/ }));
    expect(screen.getByRole('dialog', { name: 'Imagen ampliada' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar imagen ampliada' }));
    expect(screen.queryByRole('dialog')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Ver imagen ampliada de Lamp/ }));
    fireEvent.keyDown(container.firstElementChild as HTMLElement, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('uses a wide aspect ratio when asked', () => {
    render(<StorefrontImageGallery images={THREE} productName="Lamp" aspectRatio="video" />);

    expect(screen.getByRole('button', { name: /Ver imagen ampliada de Lamp/ }).className).toContain('aspect-video');
  });
});
