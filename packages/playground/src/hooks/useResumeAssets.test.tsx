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

import { renderHook, waitFor } from '@testing-library/react'
import type { Resume } from '@yamlresume/core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useResumeAssets } from './useResumeAssets'

const PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49,
  0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x04, 0x00, 0x00, 0x00, 0x03, 0x08, 0x02,
  0x00, 0x00, 0x00,
])
const URL = 'https://example.com/me.png'

function withImage(image: unknown): Resume {
  return { content: { basics: { name: 'Andy', image } } } as unknown as Resume
}

describe('useResumeAssets', () => {
  const fetchMock = vi.fn()

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock)
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    fetchMock.mockReset()
  })

  it.each([
    ['null resume', null],
    ['no image', withImage(undefined)],
    ['a local image path', withImage('me.png')],
    ['a non-string image', withImage(42)],
  ])('should not fetch for %s', (_, resume) => {
    const { result } = renderHook(() => useResumeAssets(resume))

    expect(result.current).toEqual({})
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('should load a remote image', async () => {
    fetchMock.mockResolvedValue(new Response(PNG))

    const { result } = renderHook(() => useResumeAssets(withImage(URL)))

    await waitFor(() => expect(result.current.image).toBeDefined())
    expect(fetchMock).toHaveBeenCalledWith(URL)
    expect(result.current.image).toMatchObject({
      path: URL,
      mimeType: 'image/png',
      width: 4,
      height: 3,
    })
  })

  it.each([
    ['an HTTP error', () => new Response('', { status: 404 })],
    ['a non-image response', () => new Response('<html>')],
  ])('should ignore %s', async (_, response) => {
    fetchMock.mockResolvedValue(response())

    const { result } = renderHook(() => useResumeAssets(withImage(URL)))

    await waitFor(() => expect(console.warn).toHaveBeenCalled())
    expect(result.current).toEqual({})
  })

  it('should ignore a stale download after unmount', async () => {
    let resolve: (response: Response) => void = () => {}
    fetchMock.mockReturnValue(
      new Promise<Response>((r) => {
        resolve = r
      })
    )

    const { result, unmount } = renderHook(() =>
      useResumeAssets(withImage(URL))
    )
    unmount()
    resolve(new Response(PNG))

    await new Promise((r) => setTimeout(r, 0))
    expect(result.current).toEqual({})
  })
})
