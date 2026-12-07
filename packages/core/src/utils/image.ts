/**
 * MIT License
 *
 * Copyright (c) 2023–Present PPResume (https://ppresume.com)
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to
 * deal in the Software without restriction, including without limitation the
 * rights to use, copy, modify, merge, publish, distribute, sublicense, and/or
 * sell copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in
 * all copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
 * FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS
 * IN THE SOFTWARE.
 */

import type { ImageAsset, ImageMimeType } from '@/models'

/**
 * Detect a supported image media type (PNG or JPEG) from its magic bytes.
 *
 * @param data - The raw image bytes.
 * @returns The detected media type, or `undefined` when unsupported.
 */
export function detectImageMimeType(
  data: Uint8Array
): ImageMimeType | undefined {
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
  if (png.every((byte, index) => data[index] === byte)) {
    return 'image/png'
  }

  if (data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) {
    return 'image/jpeg'
  }

  return undefined
}

/**
 * Read the pixel size of a PNG from its IHDR chunk.
 */
function getPngSize(
  data: Uint8Array
): { width: number; height: number } | undefined {
  const ihdr = [0x49, 0x48, 0x44, 0x52]
  if (
    data.length < 24 ||
    !ihdr.every((byte, index) => data[12 + index] === byte)
  ) {
    return undefined
  }

  const view = new DataView(data.buffer, data.byteOffset, data.byteLength)
  return { width: view.getUint32(16), height: view.getUint32(20) }
}

/**
 * Read the pixel size of a JPEG from its first start-of-frame (SOFn) marker.
 */
function getJpegSize(
  data: Uint8Array
): { width: number; height: number } | undefined {
  let offset = 2

  while (offset + 9 <= data.length) {
    if (data[offset] !== 0xff) return undefined

    const marker = data[offset + 1]

    // fill bytes may precede a marker
    if (marker === 0xff) {
      offset++
      continue
    }

    // SOF0-SOF15, except DHT (0xc4), JPG (0xc8) and DAC (0xcc)
    if (
      marker >= 0xc0 &&
      marker <= 0xcf &&
      marker !== 0xc4 &&
      marker !== 0xc8 &&
      marker !== 0xcc
    ) {
      // the frame header must hold precision, height and width
      if (((data[offset + 2] << 8) | data[offset + 3]) < 7) return undefined

      return {
        height: (data[offset + 5] << 8) | data[offset + 6],
        width: (data[offset + 7] << 8) | data[offset + 8],
      }
    }

    offset += 2 + ((data[offset + 2] << 8) | data[offset + 3])
  }

  return undefined
}

/**
 * Create an image asset from raw bytes.
 *
 * @param path - Path of the image relative to the generated output.
 * @param data - The raw image bytes.
 * @returns The image asset, or `undefined` when the bytes are not a supported
 * PNG or JPEG image.
 */
export function createImageAsset(
  path: string,
  data: Uint8Array
): ImageAsset | undefined {
  const mimeType = detectImageMimeType(data)
  if (!mimeType) return undefined

  const size = mimeType === 'image/png' ? getPngSize(data) : getJpegSize(data)
  if (!size || size.width === 0 || size.height === 0) return undefined

  return { path, data, mimeType, ...size }
}

/**
 * Encode an image asset as a `data:` URI.
 *
 * @param image - The image asset.
 * @returns A base64 `data:` URI for the image.
 */
export function imageAssetToDataUri(image: ImageAsset): string {
  const chunkSize = 0x8000
  let binary = ''

  for (let index = 0; index < image.data.length; index += chunkSize) {
    binary += String.fromCharCode(
      ...image.data.subarray(index, index + chunkSize)
    )
  }

  return `data:${image.mimeType};base64,${btoa(binary)}`
}
