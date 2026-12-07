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

import { describe, expect, it } from 'vitest'

import {
  createImageAsset,
  detectImageMimeType,
  imageAssetToDataUri,
} from './image'

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]

function png(width: number, height: number): Uint8Array {
  const data = new Uint8Array(24)
  data.set(PNG_SIGNATURE)
  data.set([0x49, 0x48, 0x44, 0x52], 12)
  const view = new DataView(data.buffer)
  view.setUint32(16, width)
  view.setUint32(20, height)
  return data
}

function segment(marker: number, payload: number[] = []): number[] {
  const length = payload.length + 2
  return [0xff, marker, length >> 8, length & 0xff, ...payload]
}

function jpeg(...segments: number[][]): Uint8Array {
  return new Uint8Array([0xff, 0xd8, ...segments.flat()])
}

// SOF payload: precision, height (2 bytes), width (2 bytes), components
const sof = (height: number, width: number) => [
  0x08,
  height >> 8,
  height & 0xff,
  width >> 8,
  width & 0xff,
  0x01,
]

describe(detectImageMimeType, () => {
  it('should detect png and jpeg images', () => {
    expect(detectImageMimeType(png(1, 1))).toBe('image/png')
    expect(detectImageMimeType(jpeg(segment(0xc0, sof(1, 1))))).toBe(
      'image/jpeg'
    )
  })

  it('should reject other formats', () => {
    const tests = [
      new Uint8Array([]),
      new TextEncoder().encode('GIF89a'),
      new TextEncoder().encode('<svg></svg>'),
      new Uint8Array([0xff, 0xd8]),
    ]

    for (const data of tests) {
      expect(detectImageMimeType(data)).toBeUndefined()
    }
  })
})

describe(createImageAsset, () => {
  it('should read the size of a png image', () => {
    const data = png(400, 300)

    expect(createImageAsset('image.png', data)).toEqual({
      path: 'image.png',
      data,
      mimeType: 'image/png',
      width: 400,
      height: 300,
    })
  })

  it('should read the size of a jpeg image after skipping other segments', () => {
    const data = new Uint8Array([
      ...jpeg(
        segment(0xe0, [0x4a, 0x46, 0x49, 0x46, 0x00]),
        segment(0xbe, [0x00]),
        segment(0xc4, [0x00, 0x00, 0x00, 0x00, 0x00]),
        segment(0xc8, [0x00, 0x00, 0x00, 0x00, 0x00]),
        segment(0xcc, [0x00, 0x00, 0x00, 0x00, 0x00]),
        // a fill byte before the next marker
        [0xff],
        segment(0xc2, sof(480, 640))
      ),
    ])

    expect(createImageAsset('image.jpg', data)).toMatchObject({
      mimeType: 'image/jpeg',
      width: 640,
      height: 480,
    })
  })

  it('should return undefined when the size cannot be read', () => {
    const tests = [
      // unsupported format
      new TextEncoder().encode('GIF89a'),
      // png without IHDR
      new Uint8Array(PNG_SIGNATURE),
      // png whose first chunk is not IHDR
      new Uint8Array([...png(10, 10).subarray(0, 12), 0, 0, 0, 0, 0, 0, 0, 0]),
      // jpeg whose frame header is too short to hold the size
      jpeg([0xff, 0xc0, 0x00, 0x02, 0x00, 0x00, 0x00, 0x00, 0x00]),
      // png with zero width
      png(0, 10),
      // png with zero height
      png(10, 0),
      // jpeg without a start-of-frame marker
      jpeg(segment(0xe0, [0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00])),
      // jpeg with a corrupted marker
      new Uint8Array([
        0xff, 0xd8, 0xff, 0xe0, 0x00, 0x02, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
        0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
      ]),
    ]

    for (const data of tests) {
      expect(createImageAsset('image', data)).toBeUndefined()
    }
  })
})

describe(imageAssetToDataUri, () => {
  it('should encode the image as a base64 data uri', () => {
    const image = createImageAsset('image.png', png(1, 2))
    if (!image) throw new Error('expected a png image')

    expect(imageAssetToDataUri(image)).toBe(
      `data:image/png;base64,${Buffer.from(image.data).toString('base64')}`
    )
  })

  it('should encode images larger than one chunk', () => {
    const data = new Uint8Array(0x8000 * 2 + 3)
    data.set(png(1, 1))
    const image = createImageAsset('image.png', data)
    if (!image) throw new Error('expected a png image')

    expect(imageAssetToDataUri(image)).toBe(
      `data:image/png;base64,${Buffer.from(data).toString('base64')}`
    )
  })
})
