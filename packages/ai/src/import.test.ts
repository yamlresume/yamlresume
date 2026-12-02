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

import type { ModelMessage } from 'ai'
import { generateText, streamText } from 'ai'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import yaml from 'yaml'

import { AIResumeError } from './errors'
import { importResume } from './import'
import sampleResume from './resources/resume.yml'

vi.mock('ai', () => ({
  generateText: vi.fn(),
  streamText: vi.fn(),
}))

vi.mock('consola', () => ({
  default: {
    debug: vi.fn(),
  },
}))

function createMockTextStream(chunks: string[]) {
  return async function* () {
    for (const chunk of chunks) {
      yield chunk
    }
  }
}

function firstRequest(): { prompt?: string | ModelMessage[] } {
  return vi.mocked(generateText).mock.calls[0][0] as {
    prompt?: string | ModelMessage[]
  }
}

function firstMessageParts(): Array<{ type: string; [key: string]: unknown }> {
  const prompt = firstRequest().prompt as ModelMessage[]
  return prompt[0].content as Array<{ type: string; [key: string]: unknown }>
}

describe(importResume, () => {
  const mockModel = {} as import('ai').LanguageModel
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47])

  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(generateText).mockResolvedValue({
      text: sampleResume,
    } as Awaited<ReturnType<typeof generateText>>)
  })

  afterEach(() => {
    vi.resetAllMocks()
  })

  it('builds a multimodal user message with a text prompt and file part', async () => {
    const result = await importResume(
      { attachments: [{ data: png, mediaType: 'image/png' }] },
      { model: mockModel }
    )

    expect(result).toContain('content:')
    expect(generateText).toHaveBeenCalledTimes(1)

    const request = firstRequest()
    const prompt = request.prompt as ModelMessage[]
    expect(prompt).toHaveLength(1)
    expect(prompt[0].role).toBe('user')

    const content = prompt[0].content
    expect(Array.isArray(content)).toBe(true)
    expect(content).toEqual([
      {
        type: 'text',
        text: expect.stringContaining('Extract the resume'),
      },
      {
        type: 'file',
        data: png,
        mediaType: 'image/png',
        filename: 'resume-page-1.png',
      },
    ])
  })

  it('uses attachment filenames when provided', async () => {
    await importResume(
      {
        attachments: [
          { data: png, mediaType: 'image/png', filename: 'page-one.png' },
        ],
      },
      { model: mockModel }
    )

    const content = firstMessageParts() as Array<{
      type: string
      filename?: string
    }>
    const file = content.find((part) => part.type === 'file')
    expect(file?.filename).toBe('page-one.png')
  })

  it('sends text-only sources as a single user message', async () => {
    const result = await importResume(
      { text: 'Jane Doe — Software Engineer' },
      { model: mockModel }
    )

    expect(result).toContain('content:')

    const prompt = firstRequest().prompt as ModelMessage[]
    expect(prompt).toHaveLength(1)
    expect(prompt[0].role).toBe('user')
    expect(prompt[0].content).toContain('Jane Doe — Software Engineer')
  })

  it('includes both text and attachments in a multimodal message', async () => {
    await importResume(
      {
        text: 'Jane Doe — Software Engineer',
        attachments: [{ data: png, mediaType: 'image/png' }],
      },
      { model: mockModel }
    )

    const content = firstMessageParts() as Array<{
      type: string
      text?: string
    }>
    expect(content[0].type).toBe('text')
    expect(content[0].text).toContain('Jane Doe — Software Engineer')
    expect(content.some((part) => part.type === 'file')).toBe(true)
  })

  it('supports multiple attachments and derives filenames per media type', async () => {
    await importResume(
      {
        attachments: [
          { data: png, mediaType: 'image/png' },
          { data: png, mediaType: 'image/jpeg' },
          { data: png, mediaType: 'image/webp' },
          { data: png, mediaType: 'image/gif' },
        ],
      },
      { model: mockModel }
    )

    const content = firstMessageParts()
    expect(Array.isArray(content)).toBe(true)

    const files = content.filter((part) => part.type === 'file')
    expect(files.map((file) => file.filename)).toEqual([
      'resume-page-1.png',
      'resume-page-2.jpg',
      'resume-page-3.webp',
      'resume-page-4.gif',
    ])
  })

  it('uses the provided language override', async () => {
    const result = await importResume(
      { attachments: [{ data: png, mediaType: 'image/png' }] },
      { model: mockModel, language: 'zh-hans' }
    )

    const content = firstMessageParts() as Array<{
      type: string
      text?: string
    }>
    expect(content[0]?.text).toContain("Use 'zh-hans' as locale.language.")
    expect(result).toContain('language: zh-hans')
    expect(result).not.toContain('language: en')
  })

  it('streams the response and invokes onChunk when provided', async () => {
    const chunks = [sampleResume.slice(0, 20), sampleResume.slice(20)]
    vi.mocked(streamText).mockReturnValue({
      textStream: createMockTextStream(chunks)(),
    } as unknown as Awaited<ReturnType<typeof streamText>>)

    const onChunk = vi.fn()

    const result = await importResume(
      { attachments: [{ data: png, mediaType: 'image/png' }] },
      { model: mockModel, onChunk }
    )

    expect(result).toContain('content:')
    expect(streamText).toHaveBeenCalledTimes(1)
    expect(generateText).not.toHaveBeenCalled()
    expect(onChunk).toHaveBeenCalledTimes(2)
    expect(onChunk).toHaveBeenNthCalledWith(1, chunks[0])
    expect(onChunk).toHaveBeenNthCalledWith(2, chunks[1])
  })

  it('appends default layouts by default', async () => {
    const result = await importResume(
      { attachments: [{ data: png, mediaType: 'image/png' }] },
      { model: mockModel }
    )

    expect(result).toContain('layouts:')
    expect(result).toContain('engine: latex')
  })

  it('does not append layouts or comments when disabled', async () => {
    const result = await importResume(
      { attachments: [{ data: png, mediaType: 'image/png' }] },
      { model: mockModel, withLayouts: false, withComments: false }
    )

    expect(result).not.toContain('layouts:')
    expect(result).not.toContain('# yaml-language-server:')
  })

  it('preserves raw and empty degree and skill level values', async () => {
    vi.mocked(generateText).mockResolvedValue({
      text: `content:
  basics:
    name: Jane Doe
  education:
    - institution: Example University
      area: Computer Science
      degree: Bachelor of Science
    - institution: Example College
      area: General Studies
      degree: ''
  skills:
    - name: TypeScript
      level: ''
locale:
  language: en
`,
    } as Awaited<ReturnType<typeof generateText>>)

    const result = await importResume(
      { attachments: [{ data: png, mediaType: 'image/png' }] },
      { model: mockModel }
    )

    expect(result).toContain('degree: Bachelor of Science')
    expect(result).toContain("degree: ''")
    expect(result).toContain("level: ''")
    expect(generateText).toHaveBeenCalledTimes(1)
  })

  it('normalizes misplaced profiles and rich project descriptions', async () => {
    vi.mocked(generateText).mockResolvedValue({
      text: `content:
  basics:
    name: Jane Doe
    profiles:
      - network: GitHub
        username: janedoe
  education: []
  projects:
    - name: Resume Builder
      description: |-
        - Built the editor
        - Added PDF export
locale:
  language: en
`,
    } as Awaited<ReturnType<typeof generateText>>)

    const result = await importResume(
      { text: 'Jane Doe' },
      { model: mockModel, withComments: false, withLayouts: false }
    )
    const resume = yaml.parse(result)

    expect(resume.content.basics).toEqual({ name: 'Jane Doe' })
    expect(resume.content.profiles).toEqual([
      { network: 'GitHub', username: 'janedoe' },
    ])
    expect(resume.content.projects[0]).toEqual({
      name: 'Resume Builder',
      summary: '- Built the editor\n- Added PDF export',
    })
    expect(generateText).toHaveBeenCalledTimes(1)
  })

  it('preserves incomplete section entries', async () => {
    vi.mocked(generateText).mockResolvedValue({
      text: `content:
  basics:
    name: Jane Doe
  education:
    - institution: MIT
  work:
    - name: Acme
`,
    } as Awaited<ReturnType<typeof generateText>>)

    const result = await importResume(
      { attachments: [{ data: png, mediaType: 'image/png' }] },
      { model: mockModel, withComments: false }
    )

    expect(result).toContain('- institution: MIT')
    expect(result).toContain('- name: Acme')
    expect(generateText).toHaveBeenCalledTimes(1)
  })

  it('does not retry an unsupported inferred language', async () => {
    vi.mocked(generateText).mockResolvedValue({
      text: `content:
  basics:
    name: Jane Doe
  education: []
locale:
  language: ko
`,
    } as Awaited<ReturnType<typeof generateText>>)

    const promise = importResume(
      { attachments: [{ data: png, mediaType: 'image/png' }] },
      { model: mockModel }
    )

    await expect(promise).rejects.toMatchObject({
      code: 'UNSUPPORTED_LANGUAGE',
    })
    await expect(promise).rejects.toThrow(/does not support this language yet/)
    expect(generateText).toHaveBeenCalledTimes(1)
  })

  it('retries with feedback appended to the message history', async () => {
    vi.mocked(generateText)
      .mockResolvedValueOnce({
        text: 'invalid yaml: [',
      } as Awaited<ReturnType<typeof generateText>>)
      .mockResolvedValueOnce({
        text: sampleResume,
      } as Awaited<ReturnType<typeof generateText>>)

    const result = await importResume(
      { attachments: [{ data: png, mediaType: 'image/png' }] },
      { model: mockModel, maxRetries: 2 }
    )

    expect(result).toContain('content:')
    expect(generateText).toHaveBeenCalledTimes(2)

    const secondRequest = vi.mocked(generateText).mock.calls[1][0] as {
      prompt: ModelMessage[]
    }
    expect(secondRequest.prompt).toHaveLength(2)
    expect(secondRequest.prompt[1]).toEqual({
      role: 'user',
      content: expect.stringContaining(
        'Your previous response failed validation'
      ),
    })
    expect(secondRequest.prompt[1].content).toContain('invalid yaml: [')
  })

  it('throws after exhausting retries', async () => {
    vi.mocked(generateText).mockResolvedValue({
      text: 'invalid yaml: [',
    } as Awaited<ReturnType<typeof generateText>>)

    await expect(
      importResume(
        { attachments: [{ data: png, mediaType: 'image/png' }] },
        { model: mockModel, maxRetries: 1 }
      )
    ).rejects.toThrow(AIResumeError)
  })

  it('rejects an empty input', async () => {
    await expect(importResume({}, { model: mockModel })).rejects.toThrow(
      AIResumeError
    )
    await expect(
      importResume({ attachments: [] }, { model: mockModel })
    ).rejects.toThrow(AIResumeError)

    expect(generateText).not.toHaveBeenCalled()
  })

  it('rejects an unsupported media type', async () => {
    await expect(
      importResume(
        {
          attachments: [{ data: png, mediaType: 'application/pdf' as never }],
        },
        { model: mockModel }
      )
    ).rejects.toThrow(/Unsupported import media type/)

    expect(generateText).not.toHaveBeenCalled()
  })
})
