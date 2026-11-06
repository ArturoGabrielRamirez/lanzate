/**
 * Downloads a remote image and returns it as a File, so it can go through the editor like a photo
 * the person just picked. The file takes its name from the end of the URL.
 *
 * Only for files of our own storage (see isOwnStorageUrl): other hosts refuse the request with CORS.
 */
export async function fetchAsFile(url: string, fallbackName = 'image'): Promise<File> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`fetchAsFile: ${response.status} for ${url}`)

  const blob = await response.blob()
  const name = new URL(url).pathname.split('/').pop() || fallbackName

  return new File([blob], name, { type: blob.type })
}
