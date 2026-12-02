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
import consola from 'consola'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AIResumeError } from '../errors'
import sampleResume from '../resources/resume.yml'
import { type CallLLMWithValidationOptions, callLLMWithValidation } from './llm'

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

describe(callLLMWithValidation, () => {
  const mockModel = {} as import('ai').LanguageModel
  const validYaml = sampleResume
  const invalidYaml = 'invalid yaml: ['

  const baseOptions: CallLLMWithValidationOptions = {
    model: mockModel,
    system: 'You are a helpful assistant.',
    prompt: 'Produce a valid resume.',
    task: 'generate a valid resume',
  }

  beforeEach(() => {
    vi.resetAllMocks()
  })

  afterEach(() => {
    vi.resetAllMocks()
  })

  it('returns the processed result when the model produces valid YAML', async () => {
    vi.mocked(generateText).mockResolvedValue({
      text: validYaml,
    } as Awaited<ReturnType<typeof generateText>>)

    const result = await callLLMWithValidation(baseOptions, (_text, doc) =>
      doc.toString()
    )

    expect(result).toContain('content:')
    expect(generateText).toHaveBeenCalledTimes(1)
    expect(consola.debug).toHaveBeenCalledWith(
      'Attempt 1 messages:',
      expect.any(Array)
    )
    expect(consola.debug).toHaveBeenCalledWith(
      'Attempt 1 model output:',
      validYaml
    )
  })

  it('passes temperature, maxOutputTokens, system, and prompt to generateText', async () => {
    vi.mocked(generateText).mockResolvedValue({
      text: validYaml,
    } as Awaited<ReturnType<typeof generateText>>)

    await callLLMWithValidation(
      {
        ...baseOptions,
        temperature: 0.5,
        maxOutputTokens: 2048,
      },
      (_text, doc) => doc.toString()
    )

    expect(generateText).toHaveBeenCalledWith({
      model: mockModel,
      system: baseOptions.system,
      prompt: [{ role: 'user', content: baseOptions.prompt }],
      temperature: 0.5,
      maxOutputTokens: 2048,
    })
  })

  it('streams the response and invokes onChunk when provided', async () => {
    const chunks = [validYaml.slice(0, 20), validYaml.slice(20)]
    vi.mocked(streamText).mockReturnValue({
      textStream: createMockTextStream(chunks)(),
    } as unknown as Awaited<ReturnType<typeof streamText>>)

    const onChunk = vi.fn()

    const result = await callLLMWithValidation(
      { ...baseOptions, onChunk },
      (_text, doc) => doc.toString()
    )

    expect(result).toContain('content:')
    expect(streamText).toHaveBeenCalledTimes(1)
    expect(generateText).not.toHaveBeenCalled()
    expect(onChunk).toHaveBeenCalledTimes(2)
    expect(onChunk).toHaveBeenNthCalledWith(1, chunks[0])
    expect(onChunk).toHaveBeenNthCalledWith(2, chunks[1])
  })

  it('uses default temperature, maxOutputTokens, and maxRetries', async () => {
    vi.mocked(generateText).mockResolvedValue({
      text: validYaml,
    } as Awaited<ReturnType<typeof generateText>>)

    await callLLMWithValidation(baseOptions, (_text, doc) => doc.toString())

    expect(generateText).toHaveBeenCalledWith(
      expect.objectContaining({
        temperature: 1,
        maxOutputTokens: 16384,
      })
    )
  })

  it('retries when the first response is invalid', async () => {
    vi.mocked(generateText)
      .mockResolvedValueOnce({
        text: invalidYaml,
      } as Awaited<ReturnType<typeof generateText>>)
      .mockResolvedValueOnce({
        text: validYaml,
      } as Awaited<ReturnType<typeof generateText>>)

    const result = await callLLMWithValidation(
      { ...baseOptions, maxRetries: 2 },
      (_text, doc) => doc.toString()
    )

    expect(result).toContain('content:')
    expect(generateText).toHaveBeenCalledTimes(2)
  })

  it('includes validation feedback in the retry prompt', async () => {
    vi.mocked(generateText)
      .mockResolvedValueOnce({
        text: invalidYaml,
      } as Awaited<ReturnType<typeof generateText>>)
      .mockResolvedValueOnce({
        text: validYaml,
      } as Awaited<ReturnType<typeof generateText>>)

    await callLLMWithValidation(
      { ...baseOptions, maxRetries: 2 },
      (_text, doc) => doc.toString()
    )

    const secondCall = vi.mocked(generateText).mock.calls[1][0]
    const retryMessages = secondCall?.prompt as ModelMessage[]
    expect(retryMessages).toHaveLength(2)
    expect(retryMessages[1].content).toContain(
      'Your previous response failed validation'
    )
    expect(retryMessages[1].content).toContain(invalidYaml)
  })

  it('throws AIResumeError after exhausting retries', async () => {
    vi.mocked(generateText).mockResolvedValue({
      text: invalidYaml,
    } as Awaited<ReturnType<typeof generateText>>)

    await expect(
      callLLMWithValidation({ ...baseOptions, maxRetries: 1 }, (_text, doc) =>
        doc.toString()
      )
    ).rejects.toThrow(AIResumeError)

    expect(generateText).toHaveBeenCalledTimes(2)
  })

  it('includes the task description in the final error message', async () => {
    vi.mocked(generateText).mockResolvedValue({
      text: invalidYaml,
    } as Awaited<ReturnType<typeof generateText>>)

    await expect(
      callLLMWithValidation({ ...baseOptions, maxRetries: 0 }, (_text, doc) =>
        doc.toString()
      )
    ).rejects.toThrow(
      /Failed to generate a valid resume after 1 attempt\(s\)\./
    )
  })

  it('includes all validation errors in the final error message', async () => {
    vi.mocked(generateText)
      .mockResolvedValueOnce({
        text: invalidYaml,
      } as Awaited<ReturnType<typeof generateText>>)
      .mockResolvedValueOnce({
        text: 'name: only a name',
      } as Awaited<ReturnType<typeof generateText>>)

    await expect(
      callLLMWithValidation({ ...baseOptions, maxRetries: 1 }, (_text, doc) =>
        doc.toString()
      )
    ).rejects.toThrow(/Attempt 1:.*Attempt 2:/s)

    expect(generateText).toHaveBeenCalledTimes(2)
  })

  it('throws PROVIDER_ERROR when the LLM call fails', async () => {
    vi.mocked(generateText).mockRejectedValue(new Error('network error'))

    await expect(
      callLLMWithValidation(baseOptions, (_text, doc) => doc.toString())
    ).rejects.toThrow(AIResumeError)

    await expect(
      callLLMWithValidation(baseOptions, (_text, doc) => doc.toString())
    ).rejects.toThrow('LLM provider failed: network error')
  })

  it('handles provider failures that are not Error instances', async () => {
    vi.mocked(generateText).mockRejectedValue('raw failure')

    await expect(
      callLLMWithValidation(baseOptions, (_text, doc) => doc.toString())
    ).rejects.toThrow(AIResumeError)

    await expect(
      callLLMWithValidation(baseOptions, (_text, doc) => doc.toString())
    ).rejects.toThrow('LLM provider failed: raw failure')
  })

  it('throws when retries are disabled and the first response is invalid', async () => {
    vi.mocked(generateText).mockResolvedValue({
      text: invalidYaml,
    } as Awaited<ReturnType<typeof generateText>>)

    await expect(
      callLLMWithValidation({ ...baseOptions, maxRetries: -1 }, (_text, doc) =>
        doc.toString()
      )
    ).rejects.toThrow(AIResumeError)

    expect(generateText).not.toHaveBeenCalled()
  })

  it('propagates errors thrown by postProcessResume as provider errors', async () => {
    vi.mocked(generateText).mockResolvedValue({
      text: validYaml,
    } as Awaited<ReturnType<typeof generateText>>)

    await expect(
      callLLMWithValidation(baseOptions, () => {
        throw new Error('post-processing failed')
      })
    ).rejects.toThrow(AIResumeError)

    await expect(
      callLLMWithValidation(baseOptions, () => {
        throw new Error('post-processing failed')
      })
    ).rejects.toThrow('LLM provider failed: post-processing failed')
  })

  it('retries when postProcessResume throws an AIResumeError', async () => {
    vi.mocked(generateText)
      .mockResolvedValueOnce({
        text: validYaml,
      } as Awaited<ReturnType<typeof generateText>>)
      .mockResolvedValueOnce({
        text: validYaml,
      } as Awaited<ReturnType<typeof generateText>>)

    let calls = 0
    const result = await callLLMWithValidation(
      { ...baseOptions, maxRetries: 1 },
      (_text, doc) => {
        calls += 1
        if (calls === 1) {
          throw new AIResumeError('VALIDATION_FAILED', 'custom check failed')
        }
        return doc.toString()
      }
    )

    expect(result).toContain('content:')
    expect(generateText).toHaveBeenCalledTimes(2)
  })

  it('accepts a message array as the prompt', async () => {
    const messages: ModelMessage[] = [
      { role: 'user', content: 'Extract this resume.' },
    ]

    vi.mocked(generateText).mockResolvedValue({
      text: validYaml,
    } as Awaited<ReturnType<typeof generateText>>)

    const result = await callLLMWithValidation(
      {
        model: mockModel,
        system: baseOptions.system,
        prompt: messages,
        task: baseOptions.task,
      },
      (_text, doc) => doc.toString()
    )

    expect(result).toContain('content:')
    expect(consola.debug).toHaveBeenCalledWith('Attempt 1 messages:', messages)
    expect(generateText).toHaveBeenCalledWith({
      model: mockModel,
      system: baseOptions.system,
      prompt: messages,
      temperature: 1,
      maxOutputTokens: 16384,
    })
  })

  it('appends validation feedback to a message-array prompt on retry', async () => {
    const messages: ModelMessage[] = [
      { role: 'user', content: 'Extract this resume.' },
    ]

    vi.mocked(generateText)
      .mockResolvedValueOnce({
        text: invalidYaml,
      } as Awaited<ReturnType<typeof generateText>>)
      .mockResolvedValueOnce({
        text: validYaml,
      } as Awaited<ReturnType<typeof generateText>>)

    await callLLMWithValidation(
      {
        model: mockModel,
        system: baseOptions.system,
        prompt: messages,
        task: baseOptions.task,
        maxRetries: 2,
      },
      (_text, doc) => doc.toString()
    )

    const secondCall = vi.mocked(generateText).mock.calls[1][0] as {
      prompt: ModelMessage[]
    }
    expect(secondCall.prompt).toHaveLength(2)
    expect(secondCall.prompt[1]).toEqual({
      role: 'user',
      content: expect.stringContaining(
        'Your previous response failed validation'
      ),
    })
  })
})
