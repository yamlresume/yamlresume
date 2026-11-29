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
import { ErrorType, YAMLResumeError } from '@yamlresume/core'
import {
  buildResumeFile,
  LATEX_COMPILE_TIMEOUT,
  readResumeFile,
} from '@yamlresume/node'
import { getFixture, spyOnConsola } from '@yamlresume/testing'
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
import {
  collectEngines,
  createBuildCommand,
  handleBuildCommand,
  parseTimeout,
  reportBuildFailures,
} from './build'

vi.mock('@yamlresume/node', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@yamlresume/node')>()
  return {
    ...actual,
    buildResumeFile: vi.fn(),
    readResumeFile: vi.fn(),
  }
})

describe(createBuildCommand, () => {
  let buildCommand: Command
  let buildSpy: MockedFunction<typeof buildResumeFile>
  let readSpy: MockedFunction<typeof readResumeFile>
  let consolaSpies: ReturnType<typeof spyOnConsola<'error' | 'log'>>

  beforeEach(() => {
    vi.clearAllMocks()
    buildCommand = createBuildCommand()
    buildSpy = vi
      .mocked(buildResumeFile)
      .mockResolvedValue({ outputs: [], failures: [] })
    readSpy = vi.mocked(readResumeFile).mockReturnValue({
      // @ts-expect-error
      resume: {},
      validated: 'success',
    })
    consolaSpies = spyOnConsola('error', 'log')
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('should have correct name and description', () => {
    expect(buildCommand.name()).toBe('build')
    expect(buildCommand.description()).toBe(
      'build a resume to Docx, HTML, Markdown, LaTeX/PDF or Typst/PDF'
    )
  })

  it('should require a source argument', () => {
    const args = buildCommand.registeredArguments
    expect(args).toHaveLength(1)
    expect(args[0].required).toBe(true)
    expect(args[0].description).toBe('the resume file path')
  })

  it('should build resume with default options', async () => {
    const resumePath = getFixture(__dirname, 'software-engineer.yml')

    await buildCommand.parseAsync(['yamlresume', 'build', resumePath])

    expect(readSpy).toHaveBeenCalledWith(resumePath, { validate: true })
    expect(buildSpy).toHaveBeenCalledWith(resumePath, {
      pdf: true,
      validate: false,
      engines: [],
      logger: consola,
    })
  })

  it('should pass --no-pdf option', async () => {
    const resumePath = getFixture(__dirname, 'software-engineer.yml')

    await buildCommand.parseAsync([
      'yamlresume',
      'build',
      '--no-pdf',
      resumePath,
    ])

    expect(buildSpy).toHaveBeenCalledWith(
      resumePath,
      expect.objectContaining({ pdf: false })
    )
  })

  it('should pass --no-validate option', async () => {
    const resumePath = getFixture(__dirname, 'software-engineer.yml')

    await buildCommand.parseAsync([
      'yamlresume',
      'build',
      '--no-validate',
      resumePath,
    ])

    expect(readSpy).toHaveBeenCalledWith(resumePath, { validate: false })
    expect(buildSpy).toHaveBeenCalledWith(
      resumePath,
      expect.objectContaining({ validate: false })
    )
  })

  it('should pass --output option', async () => {
    const resumePath = getFixture(__dirname, 'software-engineer.yml')
    const outputDir = '/tmp/output'

    await buildCommand.parseAsync([
      'yamlresume',
      'build',
      '--output',
      outputDir,
      resumePath,
    ])

    expect(buildSpy).toHaveBeenCalledWith(
      resumePath,
      expect.objectContaining({ output: outputDir })
    )
  })

  it('should pass --timeout option', async () => {
    const resumePath = getFixture(__dirname, 'software-engineer.yml')

    await buildCommand.parseAsync([
      'yamlresume',
      'build',
      '--timeout',
      '60',
      resumePath,
    ])

    expect(buildSpy).toHaveBeenCalledWith(
      resumePath,
      expect.objectContaining({ timeout: 60 })
    )
  })

  it('should pass --engine option', async () => {
    const resumePath = getFixture(__dirname, 'software-engineer.yml')

    await buildCommand.parseAsync([
      'yamlresume',
      'build',
      '--engine',
      'latex',
      resumePath,
    ])

    expect(buildSpy).toHaveBeenCalledWith(
      resumePath,
      expect.objectContaining({ engines: ['latex'] })
    )
  })

  it('should accept repeated and comma separated --engine values', async () => {
    const resumePath = getFixture(__dirname, 'software-engineer.yml')

    await buildCommand.parseAsync([
      'yamlresume',
      'build',
      '-e',
      'latex',
      '-e',
      'html,markdown',
      resumePath,
    ])

    expect(buildSpy).toHaveBeenCalledWith(
      resumePath,
      expect.objectContaining({ engines: ['latex', 'html', 'markdown'] })
    )
  })

  it('should handle validation failure and continue building', async () => {
    const resumePath = getFixture(__dirname, 'software-engineer.yml')
    const resumeStr = 'content:\n  basics:\n    name: 123'

    vi.spyOn(fs, 'readFileSync').mockReturnValue(resumeStr)

    vi.mocked(readResumeFile).mockReturnValue({
      // @ts-expect-error
      resume: {},
      validated: 'failed',
      errors: [
        {
          message: 'Expected string, received number',
          line: 3,
          column: 11,
          path: ['content', 'basics', 'name'],
        },
      ],
    })

    // @ts-expect-error
    const processExitSpy = vi.spyOn(process, 'exit').mockImplementation(vi.fn())

    await buildCommand.parseAsync(['yamlresume', 'build', resumePath])

    expect(consolaSpies.log).toHaveBeenCalled()
    expect(buildSpy).toHaveBeenCalledWith(
      resumePath,
      expect.objectContaining({ validate: false })
    )
    expect(processExitSpy).not.toHaveBeenCalled()
  })

  it('should handle error when building resume', async () => {
    const error = new YAMLResumeError('LATEX_COMPILE_ERROR', {
      error: 'Mock error',
    })
    buildSpy.mockRejectedValue(error)

    // @ts-expect-error
    const processExitSpy = vi.spyOn(process, 'exit').mockImplementation(vi.fn())

    const resumePath = getFixture(__dirname, 'software-engineer.yml')

    await buildCommand.parseAsync(['yamlresume', 'build', resumePath])

    expect(processExitSpy).toHaveBeenCalledTimes(1)
    expect(processExitSpy).toHaveBeenCalledWith(
      ErrorType.LATEX_COMPILE_ERROR.errno
    )
    expect(consolaSpies.error).toHaveBeenCalledTimes(1)
    expect(consolaSpies.error).toHaveBeenCalledWith(error.message)
  })

  it('should handle invalid YAML error', async () => {
    const resumePath = getFixture(__dirname, 'software-engineer.yml')
    const resumeStr = 'content: {'

    vi.spyOn(fs, 'readFileSync').mockReturnValue(resumeStr)

    const error = new YAMLResumeError('INVALID_YAML', {
      error: 'Unexpected end of flow mapping at line 1, column 11',
    })
    buildSpy.mockRejectedValue(error)

    // @ts-expect-error
    const processExitSpy = vi.spyOn(process, 'exit').mockImplementation(vi.fn())

    await buildCommand.parseAsync(['yamlresume', 'build', resumePath])

    expect(consolaSpies.log).toHaveBeenCalled()
    expect(processExitSpy).toHaveBeenCalledWith(ErrorType.INVALID_YAML.errno)
  })

  it('should handle non-YAMLResumeError errors', async () => {
    const error = new Error('Unexpected error')
    buildSpy.mockRejectedValue(error)

    // @ts-expect-error
    const processExitSpy = vi.spyOn(process, 'exit').mockImplementation(vi.fn())

    const resumePath = getFixture(__dirname, 'software-engineer.yml')

    await buildCommand.parseAsync(['yamlresume', 'build', resumePath])

    expect(processExitSpy).toHaveBeenCalledTimes(1)
    expect(processExitSpy).toHaveBeenCalledWith(1)
    expect(consolaSpies.error).toHaveBeenCalledTimes(1)
    expect(consolaSpies.error).toHaveBeenCalledWith(error.message)
  })
})

describe(handleBuildCommand, () => {
  let buildSpy: MockedFunction<typeof buildResumeFile>
  let readSpy: MockedFunction<typeof readResumeFile>

  beforeEach(() => {
    vi.clearAllMocks()
    buildSpy = vi
      .mocked(buildResumeFile)
      .mockResolvedValue({ outputs: [], failures: [] })
    readSpy = vi.mocked(readResumeFile).mockReturnValue({
      // @ts-expect-error
      resume: {},
      validated: 'success',
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('should read and build the resume with default options', async () => {
    const resumePath = getFixture(__dirname, 'software-engineer.yml')

    await handleBuildCommand(resumePath, {
      pdf: true,
      validate: true,
      timeout: LATEX_COMPILE_TIMEOUT,
      engine: [],
    })

    expect(readSpy).toHaveBeenCalledWith(resumePath, { validate: true })
    expect(buildSpy).toHaveBeenCalledWith(resumePath, {
      pdf: true,
      validate: false,
      output: undefined,
      timeout: LATEX_COMPILE_TIMEOUT,
      engines: [],
      logger: consola,
    })
  })

  it('should pass options to buildResumeFile', async () => {
    const resumePath = getFixture(__dirname, 'software-engineer.yml')

    await handleBuildCommand(resumePath, {
      pdf: false,
      validate: false,
      output: '/tmp/output',
      timeout: 60,
      engine: ['latex'],
    })

    expect(buildSpy).toHaveBeenCalledWith(
      resumePath,
      expect.objectContaining({
        pdf: false,
        validate: false,
        output: '/tmp/output',
        timeout: 60,
        engines: ['latex'],
      })
    )
  })

  it('should exit with YAMLResumeError errno on failure', async () => {
    const resumePath = getFixture(__dirname, 'software-engineer.yml')
    const error = new YAMLResumeError('LATEX_COMPILE_ERROR', {
      error: 'Mock error',
    })
    buildSpy.mockRejectedValue(error)

    const processExitSpy = vi
      .spyOn(process, 'exit')
      // @ts-expect-error
      .mockImplementation(vi.fn())

    await handleBuildCommand(resumePath, {
      pdf: true,
      validate: true,
      timeout: LATEX_COMPILE_TIMEOUT,
      engine: [],
    })

    expect(processExitSpy).toHaveBeenCalledWith(
      ErrorType.LATEX_COMPILE_ERROR.errno
    )
  })

  it('should exit with code 1 on non-YAMLResumeError errors', async () => {
    const resumePath = getFixture(__dirname, 'software-engineer.yml')
    const error = new Error('Unexpected error')
    buildSpy.mockRejectedValue(error)

    const processExitSpy = vi
      .spyOn(process, 'exit')
      // @ts-expect-error
      .mockImplementation(vi.fn())

    await handleBuildCommand(resumePath, {
      pdf: true,
      validate: true,
      timeout: LATEX_COMPILE_TIMEOUT,
      engine: [],
    })

    expect(processExitSpy).toHaveBeenCalledWith(1)
  })

  it('should report failed layouts and exit with their errno', async () => {
    const resumePath = getFixture(__dirname, 'software-engineer.yml')
    const latexError = new YAMLResumeError('LATEX_NOT_FOUND', {})
    const typstError = new YAMLResumeError('TYPST_NOT_FOUND', {})
    buildSpy.mockResolvedValue({
      outputs: ['resume.html'],
      failures: [
        { engine: 'latex', error: latexError },
        { engine: 'typst', error: typstError },
      ],
    })

    const processExitSpy = vi
      .spyOn(process, 'exit')
      // @ts-expect-error
      .mockImplementation(vi.fn())
    const errorSpy = vi.spyOn(consola, 'error').mockImplementation(vi.fn())
    const warnSpy = vi.spyOn(consola, 'warn').mockImplementation(vi.fn())

    await handleBuildCommand(resumePath, {
      pdf: true,
      validate: true,
      timeout: LATEX_COMPILE_TIMEOUT,
    })

    // Every failure is surfaced, not just the first.
    expect(errorSpy).toHaveBeenCalledWith({
      badge: false,
      message: latexError.message,
    })
    expect(errorSpy).toHaveBeenCalledWith({
      badge: false,
      message: typstError.message,
    })
    expect(warnSpy).toHaveBeenCalledWith({
      badge: false,
      message: expect.stringContaining(
        '2 layout(s) failed to build: latex, typst.'
      ),
    })

    // The exit code mirrors the first failure so scripts keep working.
    expect(processExitSpy).toHaveBeenCalledWith(ErrorType.LATEX_NOT_FOUND.errno)
  })

  it('should not exit when no layout fails', async () => {
    const resumePath = getFixture(__dirname, 'software-engineer.yml')
    const processExitSpy = vi
      .spyOn(process, 'exit')
      // @ts-expect-error
      .mockImplementation(vi.fn())

    await handleBuildCommand(resumePath, {
      pdf: true,
      validate: true,
      timeout: LATEX_COMPILE_TIMEOUT,
    })

    expect(processExitSpy).not.toHaveBeenCalled()
  })
})

describe(reportBuildFailures, () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('should do nothing when there are no failures', () => {
    const processExitSpy = vi
      .spyOn(process, 'exit')
      // @ts-expect-error
      .mockImplementation(vi.fn())
    const errorSpy = vi.spyOn(consola, 'error').mockImplementation(vi.fn())

    reportBuildFailures([], [])

    expect(processExitSpy).not.toHaveBeenCalled()
    expect(errorSpy).not.toHaveBeenCalled()
  })

  it('should exit with code 1 for non-YAMLResumeError failures', () => {
    const processExitSpy = vi
      .spyOn(process, 'exit')
      // @ts-expect-error
      .mockImplementation(vi.fn())
    vi.spyOn(consola, 'error').mockImplementation(vi.fn())
    vi.spyOn(consola, 'warn').mockImplementation(vi.fn())

    reportBuildFailures([{ engine: 'latex', error: new Error('boom') }], [])

    expect(processExitSpy).toHaveBeenCalledWith(1)
  })
})

describe(collectEngines, () => {
  it('should collect a single engine', () => {
    expect(collectEngines('latex')).toEqual(['latex'])
  })

  it('should collect comma separated engines', () => {
    expect(collectEngines('latex,typst')).toEqual(['latex', 'typst'])
  })

  it('should append to previously collected engines', () => {
    expect(collectEngines('typst', ['latex'])).toEqual(['latex', 'typst'])
  })

  it('should trim whitespace and ignore empty entries', () => {
    expect(collectEngines(' latex , , html ')).toEqual(['latex', 'html'])
  })

  it('should reject an unsupported engine', () => {
    expect(() => collectEngines('pdf')).toThrow(
      'Invalid engine: "pdf". Supported engines are: docx, html, latex, markdown, typst.'
    )
  })

  it.each(['', ',', ' , '])(
    'should reject a value that names no engine: %j',
    (value) => {
      expect(() => collectEngines(value)).toThrow(
        `No engine specified in "${value}". Supported engines are: docx, html, latex, markdown, typst.`
      )
    }
  )
})

describe(parseTimeout, () => {
  let consolaSpies: ReturnType<typeof spyOnConsola<'warn'>>

  beforeEach(() => {
    consolaSpies = spyOnConsola('warn')
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('should convert integer seconds to seconds', () => {
    expect(parseTimeout('30')).toBe(30)
  })

  it('should convert fractional seconds to seconds', () => {
    expect(parseTimeout('10.5')).toBe(10.5)
    expect(parseTimeout('0.5')).toBe(0.5)
  })

  it('should convert zero to 0 seconds', () => {
    expect(parseTimeout('0')).toBe(0)
  })

  it('should return default timeout for non-numeric values and log warning', () => {
    const result = parseTimeout('abc')
    expect(result).toBe(LATEX_COMPILE_TIMEOUT)
    expect(consolaSpies.warn).toHaveBeenCalledTimes(1)
    expect(consolaSpies.warn).toHaveBeenCalledWith(
      expect.stringContaining('Invalid timeout value: "abc"')
    )
  })

  it('should return default timeout for negative values and log warning', () => {
    const result = parseTimeout('-5')
    expect(result).toBe(LATEX_COMPILE_TIMEOUT)
    expect(consolaSpies.warn).toHaveBeenCalledTimes(1)
    expect(consolaSpies.warn).toHaveBeenCalledWith(
      expect.stringContaining('Invalid timeout value: "-5"')
    )
  })
})
