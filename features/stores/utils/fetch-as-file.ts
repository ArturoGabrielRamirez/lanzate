/**
 * Fetches a remote URL and returns it as a File object.
 * Used when the user wants to edit an existing image that is already uploaded.
 */
export async function fetchAsFile(url: string, filename: string): Promise<File> {
    const response = await fetch(url);
    const blob = await response.blob();
    return new File([blob], filename, { type: blob.type });
}
