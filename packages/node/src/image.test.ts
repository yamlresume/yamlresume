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

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { getFixture } from '@yamlresume/testing'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  getLocalImagePath,
  IMAGE_FETCH_TIMEOUT,
  isRemoteImage,
  loadResumeImage,
  MAX_IMAGE_BYTES,
} from './image'

const resumePath = getFixture(__dirname, 'software-engineer.yml')
const pngData = fs.readFileSync(getFixture(__dirname, 'avatar.png'))

describe(isRemoteImage, () => {
  it('should detect http(s) urls', () => {
    expect(isRemoteImage('https://example.com/a.png')).toBe(true)
    expect(isRemoteImage('HTTP://example.com/a.png')).toBe(true)
    expect(isRemoteImage('avatar.png')).toBe(false)
    expect(isRemoteImage('/abs/avatar.png')).toBe(false)
  })
})

describe(getLocalImagePath, () => {
  it('should resolve local images relative to the resume file', () => {
    expect(getLocalImagePath('avatar.png', '/a/b/resume.yml')).toBe(
      path.resolve('/a/b/avatar.png')
    )
    expect(getLocalImagePath('/c/avatar.png', '/a/b/resume.yml')).toBe(
      path.resolve('/c/avatar.png')
    )
    expect(
      getLocalImagePath('https://example.com/a.png', '/a/b/resume.yml')
    ).toBeUndefined()
  })
})

describe(loadResumeImage, () => {
  let outputDir: string

  beforeEach(() => {
    outputDir = fs.mkdtempSync(path.join(os.tmpdir(), 'yamlresume-image-'))
  })

  afterEach(() => {
    fs.rmSync(outputDir, { recursive: true, force: true })
    vi.unstubAllGlobals()
  })

  it('should load a local png and copy it into the output directory', async () => {
    const asset = await loadResumeImage(
      'avatar.png',
      resumePath,
      path.join(outputDir, 'nested')
    )

    expect(asset).toMatchObject({
      mimeType: 'image/png',
      width: 4,
      height: 3,
    })
    expect(asset.path).toMatch(/^image-[0-9a-f]{8}\.png$/)
    expect(fs.readFileSync(path.join(outputDir, 'nested', asset.path))).toEqual(
      pngData
    )
  })

  it('should load a local jpeg', async () => {
    const asset = await loadResumeImage('avatar.jpg', resumePath, outputDir)

    expect(asset).toMatchObject({ mimeType: 'image/jpeg', width: 4 })
    expect(asset.path).toMatch(/^image-[0-9a-f]{8}\.jpg$/)
  })

  it('should throw when the local image does not exist', async () => {
    await expect(
      loadResumeImage('missing.png', resumePath, outputDir)
    ).rejects.toMatchObject({ code: 'IMAGE_NOT_FOUND' })

    // a directory is not an image file either
    await expect(
      loadResumeImage('.', resumePath, outputDir)
    ).rejects.toMatchObject({ code: 'IMAGE_NOT_FOUND' })
  })

  it('should throw when the local image is too large', async () => {
    const largePath = path.join(outputDir, 'large.png')
    fs.writeFileSync(largePath, '')
    fs.truncateSync(largePath, MAX_IMAGE_BYTES + 1)

    await expect(
      loadResumeImage(largePath, resumePath, outputDir)
    ).rejects.toMatchObject({
      code: 'IMAGE_TOO_LARGE',
      message: `Image exceeds the maximum size of 10 MB: ${largePath}`,
    })
  })

  it('should throw when the image is not a png or jpeg', async () => {
    await expect(
      loadResumeImage('not-an-image.png', resumePath, outputDir)
    ).rejects.toMatchObject({ code: 'IMAGE_UNSUPPORTED' })
  })

  it('should download remote images', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(pngData))
    vi.stubGlobal('fetch', fetchMock)

    const url = 'https://example.com/avatar'
    const asset = await loadResumeImage(url, resumePath, outputDir)

    expect(fetchMock).toHaveBeenCalledWith(url, {
      signal: expect.any(AbortSignal),
    })
    expect(IMAGE_FETCH_TIMEOUT).toBe(30_000)
    expect(asset).toMatchObject({ mimeType: 'image/png' })
    expect(fs.existsSync(path.join(outputDir, asset.path))).toBe(true)
  })

  it('should throw when a remote image cannot be fetched', async () => {
    const url = 'https://example.com/avatar.png'

    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
    await expect(
      loadResumeImage(url, resumePath, outputDir)
    ).rejects.toMatchObject({
      code: 'IMAGE_FETCH_ERROR',
      message: `Failed to fetch image ${url}: offline`,
    })

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('', { status: 404 }))
    )
    await expect(
      loadResumeImage(url, resumePath, outputDir)
    ).rejects.toMatchObject({
      code: 'IMAGE_FETCH_ERROR',
      message: `Failed to fetch image ${url}: HTTP 404`,
    })
  })

  it('should redact the query string of remote urls in errors', async () => {
    const url = 'https://example.com/a.png?token=secret#frag'

    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new Error(`Failed to parse URL from ${url}`))
    )
    await expect(
      loadResumeImage(url, resumePath, outputDir)
    ).rejects.toMatchObject({
      message:
        'Failed to fetch image https://example.com/a.png: Failed to parse URL from https://example.com/a.png',
    })

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('hello')))
    await expect(
      loadResumeImage(url, resumePath, outputDir)
    ).rejects.toMatchObject({
      code: 'IMAGE_UNSUPPORTED',
      message: expect.not.stringContaining('secret'),
    })
  })

  it('should reject an empty remote response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null)))

    await expect(
      loadResumeImage('https://example.com/a.png', resumePath, outputDir)
    ).rejects.toMatchObject({ code: 'IMAGE_UNSUPPORTED' })
  })

  it('should reject a remote image whose declared size is too large', async () => {
    const response = new Response('x', {
      headers: { 'content-length': String(MAX_IMAGE_BYTES + 1) },
    })
    const cancel = vi.spyOn(response.body as ReadableStream, 'cancel')
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response))

    await expect(
      loadResumeImage('https://example.com/a.png', resumePath, outputDir)
    ).rejects.toMatchObject({ code: 'IMAGE_TOO_LARGE' })
    expect(cancel).toHaveBeenCalled()
  })

  it('should throw when a remote image is too large', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(new Response(new Uint8Array(MAX_IMAGE_BYTES + 1)))
    )

    await expect(
      loadResumeImage('https://example.com/a.png', resumePath, outputDir)
    ).rejects.toMatchObject({ code: 'IMAGE_TOO_LARGE' })
  })
})
