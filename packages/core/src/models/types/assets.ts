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

/** Media types of the supported profile image formats. */
export type ImageMimeType = 'image/png' | 'image/jpeg'

/**
 * A profile image that has been loaded and is ready to render.
 *
 * Renderers never read files or fetch URLs themselves. The caller (the node
 * build or the playground) loads the image and passes it to
 * `getResumeRenderer` through `RendererOptions.assets`.
 */
export type ImageAsset = {
  /**
   * Path of the image file relative to the generated output, used by engines
   * that reference the image by file name (LaTeX, Typst and Markdown).
   */
  path: string
  /** Raw image bytes. */
  data: Uint8Array
  /** Detected media type of the image. */
  mimeType: ImageMimeType
  /** Image width in pixels. */
  width: number
  /** Image height in pixels. */
  height: number
}

/** External assets a renderer may embed in the generated output. */
export type ResumeAssets = {
  /** The profile image referenced by `content.basics.image`. */
  image?: ImageAsset
}
