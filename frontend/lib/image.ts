/**
 * Re-draws a photo onto a canvas and returns a fresh JPEG. The new file carries
 * none of the original's metadata (EXIF), so a phone photo's GPS position, which
 * can reveal a donor's exact address, never leaves the device. Large photos are
 * also scaled down to at most `maxSide` pixels on the long edge.
 *
 * Returns null if the browser cannot decode the image; callers should then
 * skip the upload rather than send the original file.
 */
export async function stripImageMetadata(file: File, maxSide = 1600, quality = 0.85): Promise<Blob | null> {
  try {
    // 'from-image' applies the EXIF rotation before it is dropped, so photos stay upright.
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    return await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
  } catch {
    return null;
  }
}
