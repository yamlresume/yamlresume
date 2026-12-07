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

import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import {
  createImageAsset,
  getErrorMessage,
  type ImageAsset,
  YAMLResumeError,
} from '@yamlresume/core'

/** Maximum size of a profile image in bytes. */
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024

/** Timeout in milliseconds for downloading a remote profile image. */
export const IMAGE_FETCH_TIMEOUT = 30_000

/**
 * Check whether an image reference is an http(s) URL.
 *
 * @param image - The `basics.image` value.
 * @returns True if the image is a remote URL.
 */
export function isRemoteImage(image: string): boolean {
  return /^https?:\/\//i.test(image)
}

/**
 * Resolve a local image reference to an absolute path.
 *
 * @param image - The `basics.image` value.
 * @param resumePath - Path of the resume file the image is relative to.
 * @returns The absolute image path, or `undefined` for remote images.
 */
export function getLocalImagePath(
  image: string,
  resumePath: string
): string | undefined {
  if (isRemoteImage(image)) return undefined

  return path.resolve(path.dirname(resumePath), image)
}

/**
 * Strip the query string and fragment from a URL so signed URLs never end up
 * in error messages or build logs.
 */
function redactUrl(url: string): string {
  return url.split(/[?#]/)[0]
}

function assertImageSize(size: number, source: string): void {
  if (size > MAX_IMAGE_BYTES) {
    throw new YAMLResumeError('IMAGE_TOO_LARGE', {
      maxSize: String(MAX_IMAGE_BYTES / 1024 / 1024),
      path: source,
    })
  }
}

async function readResponseBody(
  response: Response,
  source: string
): Promise<Uint8Array> {
  if (!response.body) return new Uint8Array()

  try {
    assertImageSize(Number(response.headers.get('content-length')), source)
  } catch (error) {
    // close the connection so it does not keep the process alive
    await response.body.cancel()
    throw error
  }

  // stop downloading as soon as the limit is exceeded instead of buffering
  // the whole response first
  const chunks: Uint8Array[] = []
  let size = 0

  for await (const chunk of response.body) {
    size += chunk.length
    assertImageSize(size, source)
    chunks.push(chunk)
  }

  return Buffer.concat(chunks)
}

async function fetchImageData(url: string): Promise<Uint8Array> {
  const source = redactUrl(url)
  let response: Response

  try {
    response = await fetch(url, {
      signal: AbortSignal.timeout(IMAGE_FETCH_TIMEOUT),
    })
  } catch (error) {
    throw new YAMLResumeError('IMAGE_FETCH_ERROR', {
      url: source,
      error: getErrorMessage(error).replaceAll(url, source),
    })
  }

  if (!response.ok) {
    throw new YAMLResumeError('IMAGE_FETCH_ERROR', {
      url: source,
      error: `HTTP ${response.status}`,
    })
  }

  return readResponseBody(response, source)
}

function readImageData(imagePath: string): Uint8Array {
  if (!fs.existsSync(imagePath) || !fs.statSync(imagePath).isFile()) {
    throw new YAMLResumeError('IMAGE_NOT_FOUND', { path: imagePath })
  }

  assertImageSize(fs.statSync(imagePath).size, imagePath)
  return new Uint8Array(fs.readFileSync(imagePath))
}

/**
 * Load the profile image of a resume and copy it into the output directory.
 *
 * Remote images are downloaded. The image is written next to the generated
 * files as `image-<hash>.<ext>`, so LaTeX and Typst, which compile inside the
 * output directory, can reference it by file name.
 *
 * @param image - The `basics.image` value, a local path or an http(s) URL.
 * @param resumePath - Path of the resume file local images are relative to.
 * @param outputDir - Directory the generated files are written to.
 * @returns The loaded image asset.
 * @throws {YAMLResumeError} If the image cannot be found, fetched, or is not a
 * supported PNG/JPEG image.
 */
export async function loadResumeImage(
  image: string,
  resumePath: string,
  outputDir: string
): Promise<ImageAsset> {
  const localPath = getLocalImagePath(image, resumePath)
  const data = localPath
    ? readImageData(localPath)
    : await fetchImageData(image)

  const asset = createImageAsset('', data)
  if (!asset) {
    throw new YAMLResumeError('IMAGE_UNSUPPORTED', {
      path: localPath ?? redactUrl(image),
    })
  }

  const extension = asset.mimeType === 'image/png' ? 'png' : 'jpg'
  const hash = createHash('sha256').update(data).digest('hex').slice(0, 8)
  const fileName = `image-${hash}.${extension}`

  fs.mkdirSync(outputDir, { recursive: true })
  fs.writeFileSync(path.join(outputDir, fileName), data)

  return { ...asset, path: fileName }
}
