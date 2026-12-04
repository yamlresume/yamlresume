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

import { AIResumeError, getModelFromEnv, importResume } from '@yamlresume/ai'
import { ErrorType, YAMLResumeError } from '@yamlresume/core'
import { createMockLogger } from '@yamlresume/testing'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  detectImageMediaType,
  extractImportInput,
  importResumeFile,
  MAX_IMPORT_ATTACHMENT_BYTES,
  SUPPORTED_IMPORT_FORMATS,
} from './import'

vi.mock('@yamlresume/ai', () => ({
  importResume: vi.fn(),
  getModelFromEnv: vi.fn(() => ({ id: 'mock-model' })),
  AIResumeError: class AIResumeError extends Error {
    code: string
    constructor(code: string, message: string) {
      super(message)
      this.name = 'AIResumeError'
      this.code = code
    }
  },
}))

const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00])
const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0])
const gif = Buffer.from('GIF89a')
const webp = Buffer.from('RIFF0000WEBP')

describe(detectImageMediaType, () => {
  it('detects PNG', () => {
    expect(detectImageMediaType(png)).toBe('image/png')
  })

  it('detects JPEG', () => {
    expect(detectImageMediaType(jpeg)).toBe('image/jpeg')
  })

  it('detects GIF', () => {
    expect(detectImageMediaType(gif)).toBe('image/gif')
  })

  it('detects WebP', () => {
    expect(detectImageMediaType(webp)).toBe('image/webp')
  })

  it('returns undefined for unsupported data', () => {
    expect(detectImageMediaType(Buffer.from('not an image'))).toBeUndefined()
  })

  it('returns undefined for empty data', () => {
    expect(detectImageMediaType(new Uint8Array())).toBeUndefined()
  })
})

describe(importResumeFile, () => {
  let existsSync: ReturnType<typeof vi.spyOn>
  let statSync: ReturnType<typeof vi.spyOn>
  let readFileSync: ReturnType<typeof vi.spyOn>
  let writeFileSync: ReturnType<typeof vi.spyOn>
  let logger: ReturnType<typeof createMockLogger>

  beforeEach(() => {
    logger = createMockLogger()
    existsSync = vi
      .spyOn(fs, 'existsSync')
      .mockImplementation((filePath) => String(filePath) !== 'resume.yml')
    statSync = vi
      .spyOn(fs, 'statSync')
      .mockReturnValue({ size: png.length } as fs.Stats)
    readFileSync = vi.spyOn(fs, 'readFileSync').mockReturnValue(png)
    writeFileSync = vi.spyOn(fs, 'writeFileSync').mockImplementation(vi.fn())
    vi.mocked(importResume).mockResolvedValue('imported yaml')
  })

  afterEach(() => {
    vi.resetAllMocks()
  })

  it('imports a resume from an image file', async () => {
    await importResumeFile('resume.png', 'resume.yml', { logger })

    expect(logger.start).toHaveBeenCalledWith('Importing resume...')
    expect(getModelFromEnv).toHaveBeenCalledWith({})
    expect(importResume).toHaveBeenCalledWith(
      { attachments: [{ data: png, mediaType: 'image/png' }] },
      expect.objectContaining({
        model: { id: 'mock-model' },
      })
    )
    expect(writeFileSync).toHaveBeenCalledWith('resume.yml', 'imported yaml', {
      flag: 'wx',
    })
    expect(logger.success).toHaveBeenCalledWith(
      'Imported resume.yml successfully.'
    )
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining('schema issue(s)')
    )
  })

  it('imports multiple images as ordered pages of one resume', async () => {
    readFileSync.mockImplementation((filePath) =>
      String(filePath) === 'page-02.jpg' ? jpeg : png
    )

    await importResumeFile(
      ['page-01.png', 'page-02.jpg', 'page-03.png'],
      'resume.yml',
      { logger }
    )

    expect(importResume).toHaveBeenCalledWith(
      {
        attachments: [
          { data: png, mediaType: 'image/png' },
          { data: jpeg, mediaType: 'image/jpeg' },
          { data: png, mediaType: 'image/png' },
        ],
      },
      expect.any(Object)
    )
    expect(writeFileSync).toHaveBeenCalledWith('resume.yml', 'imported yaml', {
      flag: 'wx',
    })
  })

  it('does not warn when the imported resume is schema-valid', async () => {
    vi.mocked(importResume).mockResolvedValue(`content:
  basics:
    name: Jane Doe
  education: []
`)

    await importResumeFile('resume.png', 'resume.yml', { logger })

    expect(logger.warn).not.toHaveBeenCalled()
  })

  it('passes model and base URL overrides to getModelFromEnv', async () => {
    await importResumeFile('resume.png', 'resume.yml', {
      model: 'gpt-5',
      baseURL: 'https://custom.example.com/v1',
      logger,
    })

    expect(getModelFromEnv).toHaveBeenCalledWith({
      model: 'gpt-5',
      baseURL: 'https://custom.example.com/v1',
    })
  })

  it('passes retry, language, layout and comment options to importResume', async () => {
    await importResumeFile('resume.png', 'resume.yml', {
      maxRetries: 5,
      language: 'zh-hans',
      withLayouts: false,
      withComments: false,
      logger,
    })

    expect(importResume).toHaveBeenCalledWith(
      { attachments: [{ data: png, mediaType: 'image/png' }] },
      expect.objectContaining({
        maxRetries: 5,
        language: 'zh-hans',
        withLayouts: false,
        withComments: false,
      })
    )
  })

  it('throws a file conflict error if the output file exists', async () => {
    existsSync.mockReturnValue(true)

    await expect(
      importResumeFile('resume.png', 'resume.yml', { logger })
    ).rejects.toThrow(YAMLResumeError)

    try {
      await importResumeFile('resume.png', 'resume.yml', { logger })
    } catch (error) {
      expect(error).toBeInstanceOf(YAMLResumeError)
      expect(error.code).toBe('FILE_CONFLICT')
      expect(error.errno).toBe(ErrorType.FILE_CONFLICT.errno)
    }

    expect(importResume).not.toBeCalled()
  })

  it('throws a file not found error when the input is missing', async () => {
    existsSync.mockReturnValue(false)

    await expect(
      importResumeFile('missing.png', 'resume.yml', { logger })
    ).rejects.toThrow(YAMLResumeError)

    try {
      await importResumeFile('missing.png', 'resume.yml', { logger })
    } catch (error) {
      expect(error).toBeInstanceOf(YAMLResumeError)
      expect(error.code).toBe('FILE_NOT_FOUND')
      expect(error.errno).toBe(ErrorType.FILE_NOT_FOUND.errno)
    }

    expect(importResume).not.toBeCalled()
  })

  it('rejects when any input image is missing', async () => {
    existsSync.mockImplementation(
      (filePath) => String(filePath) === 'page-01.png'
    )

    await expect(
      importResumeFile(['page-01.png', 'missing.png'], 'resume.yml', {
        logger,
      })
    ).rejects.toMatchObject({
      code: 'FILE_NOT_FOUND',
      message: expect.stringContaining('missing.png'),
    })

    expect(importResume).not.toHaveBeenCalled()
  })

  it('throws an invalid language error for unsupported locales', async () => {
    await expect(
      importResumeFile('resume.png', 'resume.yml', {
        language: 'klingon',
        logger,
      })
    ).rejects.toThrow(YAMLResumeError)

    try {
      await importResumeFile('resume.png', 'resume.yml', {
        language: 'klingon',
        logger,
      })
    } catch (error) {
      expect(error).toBeInstanceOf(YAMLResumeError)
      expect(error.code).toBe('INVALID_LANGUAGE')
    }

    expect(importResume).not.toBeCalled()
  })

  it('throws a file read error when reading fails', async () => {
    readFileSync.mockImplementation(() => {
      throw new Error('read failed')
    })

    await expect(
      importResumeFile('resume.png', 'resume.yml', { logger })
    ).rejects.toThrow(YAMLResumeError)

    try {
      await importResumeFile('resume.png', 'resume.yml', { logger })
    } catch (error) {
      expect(error).toBeInstanceOf(YAMLResumeError)
      expect(error.code).toBe('FILE_READ_ERROR')
      expect(error.errno).toBe(ErrorType.FILE_READ_ERROR.errno)
    }

    expect(logger.debug).toHaveBeenCalledWith(
      expect.stringContaining('Error reading import input')
    )
  })

  it('rejects oversized files before reading them', async () => {
    statSync.mockReturnValue({
      size: MAX_IMPORT_ATTACHMENT_BYTES + 1,
    } as fs.Stats)

    await expect(
      importResumeFile('resume.png', 'resume.yml', { logger })
    ).rejects.toMatchObject({ code: 'IMPORT_INPUT_TOO_LARGE' })

    expect(readFileSync).not.toHaveBeenCalled()
    expect(importResume).not.toHaveBeenCalled()
  })

  it('throws an input too large error for oversized images', async () => {
    readFileSync.mockReturnValue(Buffer.alloc(MAX_IMPORT_ATTACHMENT_BYTES + 1))

    await expect(
      importResumeFile('resume.png', 'resume.yml', { logger })
    ).rejects.toThrow(YAMLResumeError)

    try {
      await importResumeFile('resume.png', 'resume.yml', { logger })
    } catch (error) {
      expect(error).toBeInstanceOf(YAMLResumeError)
      expect(error.code).toBe('IMPORT_INPUT_TOO_LARGE')
      expect(error.errno).toBe(ErrorType.IMPORT_INPUT_TOO_LARGE.errno)
    }

    expect(importResume).not.toBeCalled()
  })

  it('rejects when combined image sizes exceed the input limit', async () => {
    const data = Buffer.concat([
      png,
      Buffer.alloc(MAX_IMPORT_ATTACHMENT_BYTES - png.length),
    ])
    statSync.mockReturnValue({ size: data.length } as fs.Stats)
    readFileSync.mockReturnValue(data)

    await expect(
      importResumeFile(['page-01.png', 'page-02.png'], 'resume.yml', {
        logger,
      })
    ).rejects.toMatchObject({
      code: 'IMPORT_INPUT_TOO_LARGE',
      message: expect.stringContaining('page-02.png'),
    })

    expect(importResume).not.toHaveBeenCalled()
  })

  it('throws an unsupported input error for non-image data', async () => {
    readFileSync.mockReturnValue(Buffer.from('not an image'))

    await expect(
      importResumeFile('resume.txt', 'resume.yml', { logger })
    ).rejects.toThrow(YAMLResumeError)

    try {
      await importResumeFile('resume.txt', 'resume.yml', { logger })
    } catch (error) {
      expect(error).toBeInstanceOf(YAMLResumeError)
      expect(error.code).toBe('UNSUPPORTED_IMPORT_INPUT')
      expect(error.errno).toBe(ErrorType.UNSUPPORTED_IMPORT_INPUT.errno)
      expect(error.message).toContain('txt')
      expect(error.message).toContain(SUPPORTED_IMPORT_FORMATS)
    }

    expect(importResume).not.toBeCalled()
  })

  it('reports unknown extensions when the input has no extension', async () => {
    readFileSync.mockReturnValue(Buffer.from('not an image'))

    await expect(
      importResumeFile('resume', 'resume.yml', { logger })
    ).rejects.toThrow(/Unsupported import input: unknown/)

    expect(importResume).not.toBeCalled()
  })

  it('reports a conflict if the output appears during import', async () => {
    writeFileSync.mockImplementation(() => {
      throw Object.assign(new Error('file already exists'), { code: 'EEXIST' })
    })

    await expect(
      importResumeFile('resume.png', 'resume.yml', { logger })
    ).rejects.toMatchObject({
      code: 'FILE_CONFLICT',
      errno: ErrorType.FILE_CONFLICT.errno,
    })
  })

  it('throws a file write error when writing fails', async () => {
    writeFileSync.mockImplementation(() => {
      throw new Error('write failed')
    })

    await expect(
      importResumeFile('resume.png', 'resume.yml', { logger })
    ).rejects.toThrow(YAMLResumeError)

    try {
      await importResumeFile('resume.png', 'resume.yml', { logger })
    } catch (error) {
      expect(error).toBeInstanceOf(YAMLResumeError)
      expect(error.code).toBe('FILE_WRITE_ERROR')
      expect(error.errno).toBe(ErrorType.FILE_WRITE_ERROR.errno)
    }
  })

  it('handles non-Error values thrown while writing', async () => {
    writeFileSync.mockImplementation(() => {
      throw 'write failed'
    })

    await expect(
      importResumeFile('resume.png', 'resume.yml', { logger })
    ).rejects.toThrow(YAMLResumeError)
  })

  it('surfaces AI import errors', async () => {
    vi.mocked(importResume).mockRejectedValue(
      new AIResumeError('GENERATION_FAILED', 'AI failed')
    )

    await expect(
      importResumeFile('resume.png', 'resume.yml', { logger })
    ).rejects.toThrow(AIResumeError)
  })

  it('handles non-Error values thrown while importing', async () => {
    vi.mocked(importResume).mockRejectedValue('AI failed')

    await expect(
      importResumeFile('resume.png', 'resume.yml', { logger })
    ).rejects.toBe('AI failed')
  })

  it('calls onChunk for streamed text', async () => {
    vi.mocked(importResume).mockImplementation(async (_source, options) => {
      options.onChunk?.('Hello')
      options.onChunk?.(' world')
      return 'imported yaml'
    })

    const onChunk = vi.fn()

    await importResumeFile('resume.png', 'resume.yml', { onChunk, logger })

    expect(onChunk).toHaveBeenCalledTimes(2)
    expect(onChunk).toHaveBeenNthCalledWith(1, 'Hello')
    expect(onChunk).toHaveBeenNthCalledWith(2, ' world')
  })
})

describe(extractImportInput, () => {
  let readFileSync: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    vi.spyOn(fs, 'statSync').mockReturnValue({ size: png.length } as fs.Stats)
    readFileSync = vi.spyOn(fs, 'readFileSync').mockReturnValue(png)
  })

  afterEach(() => {
    vi.resetAllMocks()
  })

  it('returns a single image attachment for a supported image', async () => {
    const input = await extractImportInput('resume.png')

    expect(input).toEqual({
      attachments: [{ data: png, mediaType: 'image/png' }],
    })
  })

  it('rejects an empty input path list', async () => {
    await expect(extractImportInput([])).rejects.toMatchObject({
      code: 'UNSUPPORTED_IMPORT_INPUT',
      message: expect.stringContaining('none'),
    })

    expect(readFileSync).not.toHaveBeenCalled()
  })

  it('rejects oversized inputs', async () => {
    readFileSync.mockReturnValue(Buffer.alloc(MAX_IMPORT_ATTACHMENT_BYTES + 1))

    await expect(extractImportInput('resume.png')).rejects.toThrow(
      /Import input exceeds/
    )
  })

  it('rejects unsupported formats', async () => {
    readFileSync.mockReturnValue(Buffer.from('not an image'))

    await expect(extractImportInput('resume.txt')).rejects.toThrow(
      /Unsupported import input/
    )
  })
})
