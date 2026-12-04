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

import { AIResumeError } from '@yamlresume/ai'
import { ErrorType, YAMLResumeError } from '@yamlresume/core'
import { importResumeFile } from '@yamlresume/node'
import { spyOnConsola } from '@yamlresume/testing'
import type { Command } from 'commander'
import { consola } from 'consola'
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  type MockedFunction,
  vi,
} from 'vitest'

import { createAIImportCommand, handleImportCommand } from './import'

vi.mock('@yamlresume/node', async () => {
  const actual = await vi.importActual('@yamlresume/node')
  return {
    ...actual,
    importResumeFile: vi.fn(),
  }
})

const { mockSpinner, oraMock } = vi.hoisted(() => {
  const mockSpinner = {
    start: vi.fn(),
    succeed: vi.fn(),
    fail: vi.fn(),
    text: '',
  }
  mockSpinner.start.mockReturnValue(mockSpinner)

  return {
    mockSpinner,
    oraMock: vi.fn(() => mockSpinner),
  }
})

vi.mock('ora', () => ({
  default: oraMock,
}))

function resetMockSpinner() {
  mockSpinner.start.mockReturnValue(mockSpinner)
  mockSpinner.text = ''
  mockSpinner.succeed.mockClear()
  mockSpinner.fail.mockClear()
  oraMock.mockReturnValue(mockSpinner)
}

describe(createAIImportCommand, () => {
  let importCommand: Command
  let importSpy: MockedFunction<typeof importResumeFile>
  let processExitSpy: ReturnType<typeof vi.spyOn>
  let consolaSpies: ReturnType<typeof spyOnConsola<'success', 'error', 'warn'>>

  beforeEach(() => {
    resetMockSpinner()
    importCommand = createAIImportCommand()
    importSpy = vi
      .mocked(importResumeFile)
      .mockImplementation(async (_input, output, options) => {
        options?.logger?.success(`Imported ${output} successfully.`)
      })
    consolaSpies = spyOnConsola('success', 'error', 'warn')
    processExitSpy = vi
      .spyOn(process, 'exit')
      .mockImplementation((() => {}) as NodeJS.Process['exit'])
    vi.spyOn(process.stderr, 'write').mockImplementation(
      (() => true) as typeof process.stderr.write
    )
  })

  afterEach(() => {
    vi.resetAllMocks()
  })

  it('should have correct name and description', () => {
    expect(importCommand.name()).toBe('import')
    expect(importCommand.description()).toBe(
      'import a resume from one or more images with AI'
    )
  })

  it('should accept ordered image paths and an output filename', () => {
    const args = importCommand.registeredArguments
    expect(args).toHaveLength(1)
    expect(args[0].required).toBe(true)
    expect(args[0].variadic).toBe(true)
    expect(args[0].description).toBe(
      'ordered image paths followed by the output resume filename'
    )
  })

  it('should expose model, base URL, retry, language and layout options', () => {
    const options = importCommand.options
    const names = options.map((opt) => opt.long)

    expect(names).toContain('--model')
    expect(names).toContain('--base-url')
    expect(names).toContain('--retry')
    expect(names).toContain('--language')
    expect(names).toContain('--no-layouts')
    expect(names).toContain('--no-comments')
  })

  it('should document environment variables and image limits in help output', () => {
    const stdoutSpy = vi
      .spyOn(process.stdout, 'write')
      .mockImplementation(vi.fn())

    importCommand.outputHelp()

    const helpOutput = stdoutSpy.mock.calls.map((call) => call[0]).join('')
    expect(helpOutput).toContain('Environment variables:')
    expect(helpOutput).toContain('DEEPSEEK_API_KEY')
    expect(helpOutput).toContain('OPENAI_API_KEY')
    expect(helpOutput).toContain('MOONSHOT_API_KEY')
    expect(helpOutput).toContain('Import notes:')
    expect(helpOutput).toContain('page-01.png page-02.png resume.yml')
    expect(helpOutput).toContain('vision-capable model')

    stdoutSpy.mockRestore()
  })

  it('should import a resume with default options', async () => {
    await importCommand.parseAsync([
      'yamlresume',
      'import',
      'resume.png',
      'resume.yml',
    ])

    expect(importSpy).toHaveBeenCalledWith(
      ['resume.png'],
      'resume.yml',
      expect.objectContaining({
        model: undefined,
        baseURL: undefined,
        maxRetries: undefined,
        language: undefined,
        withLayouts: true,
        withComments: true,
        onChunk: expect.any(Function),
        logger: expect.any(Object),
      })
    )
    expect(consolaSpies.success).toHaveBeenCalledWith(
      'Imported resume.yml successfully.'
    )
  })

  it('should pass all input images in argument order', async () => {
    await importCommand.parseAsync([
      'yamlresume',
      'import',
      'page-01.png',
      'page-02.png',
      'page-03.png',
      'resume.yml',
    ])

    expect(importSpy).toHaveBeenCalledWith(
      ['page-01.png', 'page-02.png', 'page-03.png'],
      'resume.yml',
      expect.any(Object)
    )
  })

  it('should require an output filename after the input images', async () => {
    await importCommand.parseAsync(['yamlresume', 'import', 'resume.png'])

    expect(processExitSpy).toHaveBeenCalledWith(1)
    expect(importSpy).not.toHaveBeenCalled()
  })

  it('should pass model, base URL, retry and language options', async () => {
    await importCommand.parseAsync([
      'yamlresume',
      'import',
      '--model',
      'gpt-5',
      '--base-url',
      'https://custom.example.com/v1',
      '--retry',
      '5',
      '--language',
      'zh-hans',
      'resume.png',
      'resume.yml',
    ])

    expect(importSpy).toHaveBeenCalledWith(
      ['resume.png'],
      'resume.yml',
      expect.objectContaining({
        model: 'gpt-5',
        baseURL: 'https://custom.example.com/v1',
        maxRetries: 5,
        language: 'zh-hans',
      })
    )
  })

  it('should support disabling layouts and comments', async () => {
    await importCommand.parseAsync([
      'yamlresume',
      'import',
      '--no-layouts',
      '--no-comments',
      'resume.png',
      'resume.yml',
    ])

    expect(importSpy).toHaveBeenCalledWith(
      ['resume.png'],
      'resume.yml',
      expect.objectContaining({
        withLayouts: false,
        withComments: false,
      })
    )
  })

  it('should reject a negative --retry value', async () => {
    await expect(
      importCommand.parseAsync([
        'yamlresume',
        'import',
        '--retry',
        '-1',
        'resume.png',
        'resume.yml',
      ])
    ).rejects.toThrow('Retry count must be a non-negative integer.')

    expect(consolaSpies.success).not.toBeCalled()
  })

  it('should reject a non-numeric --retry value', async () => {
    await expect(
      importCommand.parseAsync([
        'yamlresume',
        'import',
        '--retry',
        'abc',
        'resume.png',
        'resume.yml',
      ])
    ).rejects.toThrow('Retry count must be a non-negative integer.')

    expect(consolaSpies.success).not.toBeCalled()
  })

  it('should exit with the unsupported input errno', async () => {
    importSpy.mockRejectedValue(
      new YAMLResumeError('UNSUPPORTED_IMPORT_INPUT', {
        extname: 'pdf',
        formats: 'png, jpg, jpeg, webp, gif',
      })
    )

    await importCommand.parseAsync([
      'yamlresume',
      'import',
      'resume.pdf',
      'resume.yml',
    ])

    expect(consolaSpies.success).not.toBeCalled()
    expect(consolaSpies.error).not.toHaveBeenCalled()
    expect(processExitSpy).toHaveBeenCalledWith(
      ErrorType.UNSUPPORTED_IMPORT_INPUT.errno
    )
  })

  it('should exit with code 1 on AI errors', async () => {
    importSpy.mockRejectedValue(
      new AIResumeError('GENERATION_FAILED', 'AI failed')
    )

    await importCommand.parseAsync([
      'yamlresume',
      'import',
      'resume.png',
      'resume.yml',
    ])

    expect(consolaSpies.success).not.toBeCalled()
    expect(consolaSpies.error).not.toHaveBeenCalled()
    expect(processExitSpy).toHaveBeenCalledWith(1)
  })

  it('should warn and exit for an unsupported inferred language', async () => {
    const previousExitCode = process.exitCode
    const message = 'YAMLResume does not support this language yet.'
    importSpy.mockRejectedValue(
      new AIResumeError('UNSUPPORTED_LANGUAGE', message)
    )

    try {
      await importCommand.parseAsync([
        'yamlresume',
        'import',
        'resume.png',
        'resume.yml',
      ])

      expect(consolaSpies.warn).toHaveBeenCalledWith(message)
      expect(consolaSpies.error).not.toHaveBeenCalled()
      expect(processExitSpy).not.toHaveBeenCalled()
      expect(process.exitCode).toBe(1)
    } finally {
      process.exitCode = previousExitCode
    }
  })

  it('should exit with code 1 on non-Error failures', async () => {
    importSpy.mockRejectedValue('AI failed')

    await importCommand.parseAsync([
      'yamlresume',
      'import',
      'resume.png',
      'resume.yml',
    ])

    expect(consolaSpies.error).not.toHaveBeenCalled()
    expect(processExitSpy).toHaveBeenCalledWith(1)
  })

  it('should log the stack trace when consola level is verbose', async () => {
    const originalLevel = consola.level
    consola.level = 4

    const error = new Error('import failed')
    importSpy.mockRejectedValue(error)

    await importCommand.parseAsync([
      'yamlresume',
      'import',
      'resume.png',
      'resume.yml',
    ])

    expect(consolaSpies.error).toHaveBeenCalledTimes(1)
    expect(consolaSpies.error).toHaveBeenCalledWith(error.stack)
    expect(processExitSpy).toHaveBeenCalledWith(1)

    consola.level = originalLevel
  })

  it('should start a spinner and update its text on chunks', async () => {
    importSpy.mockImplementation(async (_input, _output, options) => {
      options?.logger?.start('Importing resume...')
      options?.onChunk?.('chunk one ')
      options?.onChunk?.('chunk two')
      options?.logger?.success('Done')
    })

    await importCommand.parseAsync([
      'yamlresume',
      'import',
      'resume.png',
      'resume.yml',
    ])

    expect(oraMock).toHaveBeenCalledWith('Importing resume...')
    expect(mockSpinner.start).toHaveBeenCalled()
    expect(mockSpinner.text).toContain('chunk two')
    expect(mockSpinner.succeed).toHaveBeenCalledWith('Done')
    expect(consolaSpies.success).not.toHaveBeenCalled()
  })

  it('should append chunks without a spinner', async () => {
    importSpy.mockImplementation(async (_input, _output, options) => {
      options?.onChunk?.('chunk one ')
      options?.logger?.success('Done')
    })

    await importCommand.parseAsync([
      'yamlresume',
      'import',
      'resume.png',
      'resume.yml',
    ])

    expect(oraMock).not.toHaveBeenCalled()
    expect(consolaSpies.success).toHaveBeenCalledWith('Done')
  })

  it('should not duplicate errors through the logger', async () => {
    importSpy.mockImplementation(async (_input, _output, options) => {
      options?.logger?.error('ignored error')
      options?.logger?.success('Done')
    })

    await importCommand.parseAsync([
      'yamlresume',
      'import',
      'resume.png',
      'resume.yml',
    ])

    expect(consolaSpies.error).not.toHaveBeenCalled()
    expect(consolaSpies.success).toHaveBeenCalled()
  })
})

describe(handleImportCommand, () => {
  let importSpy: MockedFunction<typeof importResumeFile>
  let commandErrorSpy: ReturnType<typeof vi.fn>
  let fakeCommand: Command

  beforeEach(() => {
    resetMockSpinner()
    importSpy = vi
      .mocked(importResumeFile)
      .mockImplementation(async (_input, output, options) => {
        options?.logger?.success(`Imported ${output} successfully.`)
      })
    commandErrorSpy = vi.fn()
    fakeCommand = { error: commandErrorSpy } as unknown as Command
  })

  afterEach(() => {
    vi.resetAllMocks()
  })

  it('should call importResumeFile with parsed options', async () => {
    await handleImportCommand.call(fakeCommand, ['resume.png'], 'resume.yml', {
      model: 'gpt-5',
      baseUrl: 'https://custom.example.com/v1',
      retry: 3,
      language: 'en',
      layouts: false,
      comments: true,
    })

    expect(importSpy).toHaveBeenCalledWith(
      ['resume.png'],
      'resume.yml',
      expect.objectContaining({
        model: 'gpt-5',
        baseURL: 'https://custom.example.com/v1',
        maxRetries: 3,
        language: 'en',
        withLayouts: false,
        withComments: true,
      })
    )
  })

  it('should report YAMLResumeError via command.error', async () => {
    importSpy.mockRejectedValue(
      new YAMLResumeError('IMPORT_INPUT_TOO_LARGE', {
        maxSize: '20',
        path: 'resume.png',
      })
    )

    await handleImportCommand.call(fakeCommand, ['resume.png'], 'resume.yml', {
      layouts: true,
      comments: true,
    })

    expect(commandErrorSpy).toHaveBeenCalledWith(
      expect.stringContaining('resume.png'),
      {
        exitCode: ErrorType.IMPORT_INPUT_TOO_LARGE.errno,
      }
    )
  })

  it('should report non-YAMLResumeError with exit code 1', async () => {
    importSpy.mockRejectedValue('AI failed')

    await handleImportCommand.call(fakeCommand, ['resume.png'], 'resume.yml', {
      layouts: true,
      comments: true,
    })

    expect(commandErrorSpy).toHaveBeenCalledWith('AI failed', {
      exitCode: 1,
    })
  })
})
