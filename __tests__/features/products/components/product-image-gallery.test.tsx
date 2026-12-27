/**
 * ProductImageGallery Tests (admin product detail)
 *
 * Verifies the arrows (global Button, outside the clickable image), the thumbnails and the zoom,
 * which is the global ImageLightbox. next/image is replaced by a plain <img>.
 */

import { describe, expect, it, mock } from 'bun:test';

mock.module('next/image', () => ({
  default: ({ src, alt, className }: { src: string; alt: string; className?: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} className={className} />
  ),
}));

import { fireEvent, render, screen } from '@/__tests__/helpers/render-with-intl';
import { ProductImageGallery } from '@/features/products/components/product-image-gallery';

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

describe('ProductImageGallery', () => {
  it('has no arrows with a single image', () => {
    render(<ProductImageGallery images={[image(1)]} productName="Lamp" />);

    expect(screen.queryByRole('button', { name: 'Siguiente imagen' })).toBeNull();
  });

  it('moves with the arrows and wraps around', () => {
    render(<ProductImageGallery images={THREE} productName="Lamp" />);

    fireEvent.click(screen.getByRole('button', { name: 'Siguiente imagen' }));
    expect(mainImage().alt).toBe('Photo 2');

    fireEvent.click(screen.getByRole('button', { name: 'Imagen anterior' }));
    fireEvent.click(screen.getByRole('button', { name: 'Imagen anterior' }));
    expect(mainImage().alt).toBe('Photo 3');
  });

  it('arrows are not nested inside the clickable image', () => {
    render(<ProductImageGallery images={THREE} productName="Lamp" />);

    const main = screen.getByRole('button', { name: /Ver imagen ampliada de Lamp/ });
    expect(main.querySelector('button')).toBeNull();
  });

  it('opens the zoom as a dialog and closes it', () => {
    render(<ProductImageGallery images={THREE} productName="Lamp" />);

    fireEvent.click(screen.getByRole('button', { name: /Ver imagen ampliada de Lamp/ }));
    expect(screen.getByRole('dialog')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Cerrar/ }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
