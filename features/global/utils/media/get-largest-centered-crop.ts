/** A crop in percent of the image, as react-image-crop uses it. */
export interface PercentCropBox {
  unit: '%'
  x: number
  y: number
  width: number
  height: number
}

/**
 * The biggest crop with the given aspect ratio (width / height, in pixels) that fits inside an
 * image of `imageWidth` x `imageHeight`, centered. It touches the sides of the image along the
 * shorter one, so a nearly square logo starts fully selected and the person only has to shrink it.
 */
export function getLargestCenteredCrop(aspectRatio: number, imageWidth: number, imageHeight: number): PercentCropBox {
  const imageRatio = imageWidth / imageHeight

  // Wider than the crop: the full height is used; taller: the full width is
  const width = imageRatio >= aspectRatio ? (aspectRatio / imageRatio) * 100 : 100
  const height = imageRatio >= aspectRatio ? 100 : (imageRatio / aspectRatio) * 100

  return { unit: '%', x: (100 - width) / 2, y: (100 - height) / 2, width, height }
}
