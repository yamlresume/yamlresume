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

import {
  createImageAsset,
  type Resume,
  type ResumeAssets,
} from '@yamlresume/core'
import { useEffect, useState } from 'react'

/**
 * Get the remote `basics.image` URL of a resume.
 *
 * Local paths cannot be read in the browser, so only `http(s)` URLs are
 * returned.
 */
function getRemoteImage(resume: Resume | null): string | undefined {
  const image: unknown = resume?.content?.basics?.image

  return typeof image === 'string' && /^https?:\/\//i.test(image)
    ? image
    : undefined
}

/**
 * Download the image and turn it into resume assets.
 */
async function loadImageAssets(source: string): Promise<ResumeAssets> {
  try {
    const response = await fetch(source)
    if (!response.ok) throw new Error(`HTTP ${response.status}`)

    const image = createImageAsset(
      source,
      new Uint8Array(await response.arrayBuffer())
    )
    if (!image) throw new Error('not a PNG or JPEG image')

    return { image }
  } catch (error) {
    console.warn(`Failed to load resume image ${source}:`, error)
    return {}
  }
}

/**
 * A React hook that loads the assets of a resume in the browser.
 *
 * A remote `basics.image` is downloaded once per URL. Local image paths are
 * ignored because the playground has no access to the file system.
 *
 * @param resume - The parsed resume, or `null`.
 * @returns The loaded assets, empty until the image is available.
 */
export function useResumeAssets(resume: Resume | null): ResumeAssets {
  const source = getRemoteImage(resume)
  const [assets, setAssets] = useState<ResumeAssets>({})

  useEffect(() => {
    let cancelled = false

    setAssets({})
    if (source) {
      loadImageAssets(source).then((loaded) => {
        if (!cancelled) setAssets(loaded)
      })
    }

    return () => {
      cancelled = true
    }
  }, [source])

  return assets
}
