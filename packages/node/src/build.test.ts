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
import { type Resume, YAMLResumeError } from '@yamlresume/core'
import {
  createExecaResult,
  createMockLogger,
  getFixture,
} from '@yamlresume/testing'
import { execa } from 'execa'
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  type MockedFunction,
  vi,
} from 'vitest'
import which from 'which'
import {
  BUILD_ENGINES,
  buildResumeFile,
  isBuildEngine,
  logBuildFailures,
  normalizeExtension,
} from './build'
import { readResumeFile } from './read'
import {
  getAuxPath,
  getPdfPath,
  getTypstPdfPath,
  inferOutput,
  inferTypstOutput,
  LATEX_COMPILE_TIMEOUT,
  TYPST_COMPILE_TIMEOUT,
} from './utils'

// Mock execa
vi.mock('execa', () => ({
  execa: vi.fn(),
}))

// Mock readResumeFile
vi.mock('./read', async () => {
  const actual = await vi.importActual('./read')
  return {
    ...actual,
    readResumeFile: vi.fn((...args) => actual.readResumeFile(...args)),
  }
})

describe(normalizeExtension, () => {
  it('should normalize file extension', () => {
    const tests = [
      { extension: '.tex', expected: 'tex' },
      { extension: '.md', expected: 'markdown' },
      { extension: '.json', expected: 'json' },
      { extension: 'pdf', expected: 'pdf' },
    ]

    tests.forEach(({ extension, expected }) => {
      expect(normalizeExtension(extension)).toBe(expected)
    })
  })
})

describe(isBuildEngine, () => {
  it('should accept supported engines', () => {
    for (const engine of BUILD_ENGINES) {
      expect(isBuildEngine(engine)).toBe(true)
    }
  })

  it('should reject unsupported engines', () => {
    expect(isBuildEngine('pdf')).toBe(false)
    expect(isBuildEngine('Latex')).toBe(false)
  })
})

describe(logBuildFailures, () => {
  it('should do nothing when there are no failures', () => {
    const logger = createMockLogger()

    logBuildFailures([], ['resume.html'], logger)

    expect(logger.error).not.toHaveBeenCalled()
    expect(logger.warn).not.toHaveBeenCalled()
  })

  it('should report every failure and note the successful layouts', () => {
    const logger = createMockLogger()
    const latexError = new YAMLResumeError('LATEX_NOT_FOUND', {})
    const typstError = new YAMLResumeError('TYPST_NOT_FOUND', {})

    logBuildFailures(
      [
        { engine: 'latex', error: latexError },
        { engine: 'typst', error: typstError },
      ],
      ['resume.html'],
      logger
    )

    expect(logger.error).toHaveBeenCalledWith(latexError.message)
    expect(logger.error).toHaveBeenCalledWith(typstError.message)
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining(
        '2 layout(s) failed to build: latex, typst. The other layouts were written successfully.'
      )
    )
  })

  it('should note when no layouts were written', () => {
    const logger = createMockLogger()

    logBuildFailures(
      [{ engine: 'latex', error: new Error('boom') }],
      [],
      logger
    )

    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining(
        '1 layout(s) failed to build: latex. No layouts were written.'
      )
    )
  })

  it('should not require a logger', () => {
    expect(() =>
      logBuildFailures([{ engine: 'latex', error: new Error('boom') }], [])
    ).not.toThrow()
  })
})

describe(buildResumeFile, () => {
  let execSpy: MockedFunction<typeof execa>
  let _whichSpy: ReturnType<typeof vi.spyOn>
  let logger: ReturnType<typeof createMockLogger>
  let tempDir: string
  let resumePath: string

  beforeEach(() => {
    execSpy = vi.mocked(execa).mockImplementation((async (
      command: string,
      args: string[]
    ) => {
      if (command === 'typst' && args[0] === '--version') {
        return createExecaResult({ stdout: 'typst 0.13.0 (test)' })
      }

      return createExecaResult()
    }) as never)
    _whichSpy = vi
      // biome-ignore lint/suspicious/noExplicitAny: ignore
      .spyOn(which, 'sync' as any)
      .mockReturnValue('/usr/bin/xelatex')
    logger = createMockLogger()

    // Work on a throwaway copy of the fixture so the generated outputs never
    // touch the checked-in `fixtures` directory (which would race with other
    // test files running in parallel and leave artifacts behind).
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'yamlresume-build-'))
    resumePath = path.join(tempDir, 'resume.yml')
    fs.copyFileSync(getFixture(__dirname, 'software-engineer.yml'), resumePath)
  })

  afterEach(() => {
    vi.resetAllMocks()
    fs.rmSync(tempDir, { recursive: true, force: true })
  })

  /**
   * Simulate the LaTeX compiler writing its default `<base>.pdf` output so the
   * build can move it to the source-mirrored name.
   */
  function mockPdfCompiler() {
    execSpy.mockImplementation((async (...callArgs: unknown[]) => {
      const [command, args, options] = callArgs as [
        string,
        string[],
        { cwd?: string } | undefined,
      ]

      if (command === 'typst' && args[0] === '--version') {
        return createExecaResult({ stdout: 'typst 0.13.0 (test)' })
      }

      if (command === 'xelatex') {
        const input = args[args.length - 1] ?? ''
        const cwd = String(options?.cwd ?? tempDir)
        fs.writeFileSync(
          path.join(cwd, `${path.basename(input, '.tex')}.pdf`),
          'pdf'
        )
      }

      if (command === 'typst') {
        const cwd = String(options?.cwd ?? tempDir)
        const output = args[2] ?? path.basename(getTypstPdfPath(args[1] ?? ''))
        fs.writeFileSync(path.resolve(cwd, output), 'pdf')
      }

      return createExecaResult()
    }) as never)
  }

  it('should generate docx file', async () => {
    vi.mocked(readResumeFile).mockReturnValue({
      resume: {
        // @ts-expect-error
        content: {},
        layouts: [{ engine: 'docx', template: 'banking' }],
      },
      validated: 'success',
    })

    const result = await buildResumeFile(resumePath, { logger })

    expect(execSpy).not.toBeCalled()
    expect(result.outputs).toHaveLength(1)
    expect(result.outputs[0]).toMatch(/\.docx$/)
  })

  it('should generate a tex file if pdf option is false', async () => {
    const texFile = inferOutput(resumePath)

    const result = await buildResumeFile(resumePath, { pdf: false, logger })

    expect(execSpy).toHaveBeenCalledTimes(0)
    expect(result.outputs).toContain(texFile)
  })

  it('should generate a pdf file', async () => {
    const texFile = inferOutput(resumePath)
    const pdfFile = getPdfPath(texFile)

    mockPdfCompiler()

    const result = await buildResumeFile(resumePath, { logger })

    expect(execSpy).toHaveBeenCalledTimes(1)
    expect(execSpy).toHaveBeenCalledWith(
      'xelatex',
      ['-halt-on-error', path.basename(texFile)],
      {
        cwd: path.dirname(path.resolve(texFile)),
        encoding: 'utf8',
        // execa use ms, but our timeout is in seconds, so we need to convert it
        // to ms
        timeout: LATEX_COMPILE_TIMEOUT * 1000,
      }
    )

    expect(result.outputs).toContain(texFile)
    expect(result.outputs).toContain(pdfFile)
  })

  it('should generate a typ file if pdf option is false', async () => {
    const { resume } = readResumeFile(resumePath)
    vi.mocked(readResumeFile).mockReturnValue({
      resume: { ...resume, layouts: [{ engine: 'typst' as const }] },
      validated: 'success',
    })

    const typFile = inferTypstOutput(resumePath)

    const result = await buildResumeFile(resumePath, { pdf: false, logger })

    expect(execSpy).not.toBeCalled()
    expect(result.outputs).toContain(typFile)
  })

  it('should generate a pdf file with typst engine', async () => {
    const { resume } = readResumeFile(resumePath)
    vi.mocked(readResumeFile).mockReturnValue({
      resume: { ...resume, layouts: [{ engine: 'typst' as const }] },
      validated: 'success',
    })

    const typFile = inferTypstOutput(resumePath)
    const pdfFile = getTypstPdfPath(typFile)

    mockPdfCompiler()

    const result = await buildResumeFile(resumePath, { logger })

    expect(execSpy).toHaveBeenCalledTimes(2)
    expect(execSpy).toHaveBeenNthCalledWith(1, 'typst', ['--version'], {
      encoding: 'utf8',
    })
    expect(execSpy).toHaveBeenNthCalledWith(
      2,
      'typst',
      ['compile', path.basename(typFile)],
      {
        cwd: path.dirname(path.resolve(typFile)),
        encoding: 'utf8',
        timeout: TYPST_COMPILE_TIMEOUT * 1000,
      }
    )

    expect(result.outputs).toContain(typFile)
    expect(result.outputs).toContain(pdfFile)
  })

  it('should rerun LaTeX when auxiliary file changes', async () => {
    const texFile = inferOutput(resumePath)
    const auxPath = getAuxPath(texFile)

    fs.writeFileSync(auxPath, 'initial')

    execSpy.mockImplementation(async () => {
      fs.writeFileSync(auxPath, 'stable')
      fs.writeFileSync(path.join(path.dirname(auxPath), 'resume.pdf'), 'pdf')
      return {
        stdout: 'mocked output',
        stderr: '',
        exitCode: 0,
        command: '',
        escapedCommand: '',
        failed: false,
        killed: false,
        signal: undefined,
        signalDescription: undefined,
        timedOut: false,
        isCanceled: false,
        cwd: '',
        durationMs: 0,
        pipedFrom: [],
        all: undefined,
      }
    })

    await buildResumeFile(resumePath, { logger })

    expect(execSpy).toHaveBeenCalledTimes(2)
  })

  it('should not rerun LaTeX when auxiliary file is stable', async () => {
    const texFile = inferOutput(resumePath)
    const auxPath = getAuxPath(texFile)

    fs.writeFileSync(auxPath, 'stable')
    mockPdfCompiler()

    await buildResumeFile(resumePath, { logger })

    expect(execSpy).toHaveBeenCalledTimes(1)
  })

  it('should record a failure instead of throwing when generating pdf fails', async () => {
    execSpy.mockRejectedValue(new Error('Mock error'))

    const result = await buildResumeFile(resumePath, { logger })

    expect(execSpy).toHaveBeenCalledTimes(1)
    expect(result.failures).toHaveLength(1)
    expect(result.failures[0]?.engine).toBe('latex')
    expect(result.failures[0]?.error).toBeInstanceOf(YAMLResumeError)
    // the .tex source is still reported as an output
    expect(result.outputs).toContain(path.join(tempDir, 'resume.tex'))
  })

  it('should handle timeout when generating pdf', async () => {
    const timeoutError = Object.assign(new Error('Command timed out'), {
      timedOut: true,
      stdout: 'Partial LaTeX output before timeout',
      stderr: 'Some error output',
    })
    execSpy.mockRejectedValue(timeoutError)

    const result = await buildResumeFile(resumePath, { logger })

    expect(execSpy).toHaveBeenCalledTimes(1)
    expect(result.failures).toHaveLength(1)
    expect(result.failures[0]?.error).toMatchObject({
      code: 'LATEX_COMPILE_TIMEOUT',
    })
  })

  it('should handle timeout without stdout or stderr', async () => {
    const timeoutError = Object.assign(new Error('Command timed out'), {
      timedOut: true,
    })
    execSpy.mockRejectedValue(timeoutError)

    const result = await buildResumeFile(resumePath, { logger })

    expect(execSpy).toHaveBeenCalledTimes(1)
    expect(result.failures).toHaveLength(1)
    expect(result.failures[0]?.error).toMatchObject({
      code: 'LATEX_COMPILE_TIMEOUT',
    })
  })

  it('should disable timeout when set to 0', async () => {
    const texFile = inferOutput(resumePath)

    mockPdfCompiler()

    await buildResumeFile(resumePath, { timeout: 0, logger })

    expect(execSpy).toHaveBeenCalledWith(
      'xelatex',
      ['-halt-on-error', path.basename(texFile)],
      {
        cwd: path.dirname(path.resolve(texFile)),
        encoding: 'utf8',
        timeout: undefined,
      }
    )
  })

  it('should generate pdf file in output directory', async () => {
    const outputDir = path.join(tempDir, 'output')
    const texFile = inferOutput(resumePath, outputDir)

    mockPdfCompiler()

    const result = await buildResumeFile(resumePath, {
      pdf: true,
      output: outputDir,
      logger,
    })

    expect(execSpy).toHaveBeenCalledTimes(1)
    expect(execSpy).toHaveBeenCalledWith(
      'xelatex',
      ['-halt-on-error', path.basename(texFile)],
      {
        cwd: path.resolve(outputDir),
        encoding: 'utf8',
        timeout: LATEX_COMPILE_TIMEOUT * 1000,
      }
    )

    expect(result.outputs).toContain(texFile)
  })

  it('should keep building other layouts when a PDF engine is missing', async () => {
    // No TeX and no Typst on this machine.
    vi.mocked(which.sync).mockImplementation(() => {
      throw new Error('not found')
    })
    vi.mocked(readResumeFile).mockReturnValue({
      resume: {
        // @ts-expect-error
        content: {},
        layouts: [
          { engine: 'html', template: 'calm' },
          { engine: 'latex', template: 'jake' },
          { engine: 'docx', template: 'calm' },
          { engine: 'markdown' },
          { engine: 'typst', template: 'jake' },
        ],
      },
      validated: 'success',
    })

    const result = await buildResumeFile(resumePath, { logger })

    // The engine-independent layouts still land on disk.
    expect(result.outputs).toEqual([
      path.join(tempDir, 'resume.html'),
      path.join(tempDir, 'resume.tex'),
      path.join(tempDir, 'resume.docx'),
      path.join(tempDir, 'resume.md'),
      path.join(tempDir, 'resume.typ'),
    ])

    // Both PDF engines are reported, and the error explains what is missing.
    expect(result.failures).toHaveLength(2)
    expect(result.failures.map((failure) => failure.engine)).toEqual([
      'latex',
      'typst',
    ])
    expect(result.failures[0]?.error).toMatchObject({
      code: 'LATEX_NOT_FOUND',
    })
    expect(result.failures[1]?.error).toMatchObject({
      code: 'TYPST_NOT_FOUND',
    })

    expect(fs.existsSync(path.join(tempDir, 'resume.docx'))).toBe(true)
    expect(fs.existsSync(path.join(tempDir, 'resume.md'))).toBe(true)
  })

  it('should keep building later layouts when an earlier one fails', async () => {
    execSpy.mockImplementation((async (command: string, args: string[]) => {
      if (command === 'typst' && args[0] === '--version') {
        return createExecaResult({ stdout: 'typst 0.13.0 (test)' })
      }

      // LaTeX blows up, Typst succeeds.
      if (command === 'xelatex') {
        throw new Error('LaTeX exploded')
      }

      const cwd = tempDir
      const output = args[2] ?? path.basename(getTypstPdfPath(args[1] ?? ''))
      fs.writeFileSync(path.resolve(cwd, output), 'pdf')

      return createExecaResult()
    }) as never)

    vi.mocked(readResumeFile).mockReturnValue({
      resume: {
        // @ts-expect-error
        content: {},
        layouts: [
          { engine: 'latex', template: 'jake' },
          { engine: 'markdown' },
          { engine: 'typst', template: 'jake' },
        ],
      },
      validated: 'success',
    })

    const result = await buildResumeFile(resumePath, { logger })

    expect(result.failures).toHaveLength(1)
    expect(result.failures[0]?.engine).toBe('latex')
    expect(result.outputs).toEqual([
      path.join(tempDir, 'resume.tex'),
      path.join(tempDir, 'resume.md'),
      path.join(tempDir, 'resume.typ'),
      path.join(tempDir, 'resume.typ.pdf'),
    ])
  })

  it('should use multiple layouts when provided', async () => {
    vi.mocked(readResumeFile).mockReturnValue({
      resume: {
        // @ts-expect-error
        content: {},
        layouts: [
          { engine: 'latex', template: 'moderncv-banking' },
          { engine: 'latex', template: 'moderncv-classic' },
        ],
      },
      validated: 'success',
    })

    mockPdfCompiler()

    const result = await buildResumeFile(resumePath, { logger })

    expect(execSpy).toHaveBeenCalledTimes(2)
    expect(result.outputs).toEqual([
      path.join(tempDir, 'resume.0.tex'),
      path.join(tempDir, 'resume.0.pdf'),
      path.join(tempDir, 'resume.1.tex'),
      path.join(tempDir, 'resume.1.pdf'),
    ])
  })

  it('should disambiguate LaTeX and Typst PDFs when both engines are enabled', async () => {
    vi.mocked(readResumeFile).mockReturnValue({
      resume: {
        // @ts-expect-error
        content: {},
        layouts: [
          { engine: 'latex', template: 'jake' },
          { engine: 'typst', template: 'jake' },
        ],
      },
      validated: 'success',
    })
    mockPdfCompiler()

    const result = await buildResumeFile(resumePath, { logger })

    expect(result.outputs).toEqual([
      path.join(tempDir, 'resume.tex'),
      path.join(tempDir, 'resume.tex.pdf'),
      path.join(tempDir, 'resume.typ'),
      path.join(tempDir, 'resume.typ.pdf'),
    ])
    expect(new Set(result.outputs).size).toBe(result.outputs.length)
    expect(fs.existsSync(path.join(tempDir, 'resume.tex.pdf'))).toBe(true)
    expect(fs.existsSync(path.join(tempDir, 'resume.pdf'))).toBe(false)

    expect(execSpy).toHaveBeenNthCalledWith(
      1,
      'xelatex',
      ['-halt-on-error', 'resume.tex'],
      {
        cwd: tempDir,
        encoding: 'utf8',
        timeout: LATEX_COMPILE_TIMEOUT * 1000,
      }
    )
    expect(execSpy).toHaveBeenNthCalledWith(2, 'typst', ['--version'], {
      encoding: 'utf8',
    })
    expect(execSpy).toHaveBeenNthCalledWith(
      3,
      'typst',
      ['compile', 'resume.typ', 'resume.typ.pdf'],
      {
        cwd: tempDir,
        encoding: 'utf8',
        timeout: TYPST_COMPILE_TIMEOUT * 1000,
      }
    )
  })

  it('should skip layouts with unknown engines', async () => {
    vi.mocked(readResumeFile).mockReturnValue({
      resume: {
        // @ts-expect-error
        content: {},
        layouts: [
          { engine: 'unknown', template: 'jake' },
          { engine: 'latex', template: 'jake' },
        ],
      },
      validated: 'success',
    })

    const result = await buildResumeFile(resumePath, { pdf: false, logger })

    expect(result.outputs).toEqual([path.join(tempDir, 'resume.tex')])
  })

  it('should reject conflicting output paths', async () => {
    vi.mocked(readResumeFile).mockReturnValue({
      resume: {
        // @ts-expect-error
        content: {},
        layouts: [{ engine: 'latex', template: 'jake' }],
      },
      validated: 'success',
    })
    const utils = await import('./utils')
    vi.spyOn(utils, 'getPdfPath').mockImplementation((texPath) => texPath)

    await expect(
      buildResumeFile(resumePath, { pdf: false, logger })
    ).rejects.toMatchObject({ code: 'FILE_CONFLICT' })
  })

  it('should keep source names stable when pdf is disabled', async () => {
    vi.mocked(readResumeFile).mockReturnValue({
      resume: {
        // @ts-expect-error
        content: {},
        layouts: [
          { engine: 'latex', template: 'jake' },
          { engine: 'typst', template: 'jake' },
        ],
      },
      validated: 'success',
    })

    const result = await buildResumeFile(resumePath, { pdf: false, logger })

    expect(execSpy).not.toBeCalled()
    expect(result.outputs).toEqual([
      path.join(tempDir, 'resume.tex'),
      path.join(tempDir, 'resume.typ'),
    ])
  })

  it('should index multiple layouts of the same PDF engine alongside another engine', async () => {
    vi.mocked(readResumeFile).mockReturnValue({
      resume: {
        // @ts-expect-error
        content: {},
        layouts: [
          { engine: 'latex', template: 'jake' },
          { engine: 'latex', template: 'moderncv-banking' },
          { engine: 'typst', template: 'jake' },
        ],
      },
      validated: 'success',
    })
    mockPdfCompiler()

    const result = await buildResumeFile(resumePath, { logger })

    expect(result.outputs).toEqual([
      path.join(tempDir, 'resume.0.tex'),
      path.join(tempDir, 'resume.0.tex.pdf'),
      path.join(tempDir, 'resume.1.tex'),
      path.join(tempDir, 'resume.1.tex.pdf'),
      path.join(tempDir, 'resume.typ'),
      path.join(tempDir, 'resume.typ.pdf'),
    ])
    expect(new Set(result.outputs).size).toBe(result.outputs.length)
    expect(execSpy).toHaveBeenCalledTimes(4)
  })

  it('should apply the source-mirrored pdf names in the output directory', async () => {
    vi.mocked(readResumeFile).mockReturnValue({
      resume: {
        // @ts-expect-error
        content: {},
        layouts: [
          { engine: 'latex', template: 'jake' },
          { engine: 'typst', template: 'jake' },
        ],
      },
      validated: 'success',
    })
    mockPdfCompiler()

    const outputDir = path.join(tempDir, 'output')
    const result = await buildResumeFile(resumePath, {
      output: outputDir,
      logger,
    })

    expect(result.outputs).toEqual([
      path.join(outputDir, 'resume.tex'),
      path.join(outputDir, 'resume.tex.pdf'),
      path.join(outputDir, 'resume.typ'),
      path.join(outputDir, 'resume.typ.pdf'),
    ])
    expect(execSpy).toHaveBeenNthCalledWith(
      1,
      'xelatex',
      ['-halt-on-error', 'resume.tex'],
      {
        cwd: path.resolve(outputDir),
        encoding: 'utf8',
        timeout: LATEX_COMPILE_TIMEOUT * 1000,
      }
    )
    expect(execSpy).toHaveBeenNthCalledWith(2, 'typst', ['--version'], {
      encoding: 'utf8',
    })
    expect(execSpy).toHaveBeenNthCalledWith(
      3,
      'typst',
      ['compile', 'resume.typ', 'resume.typ.pdf'],
      {
        cwd: path.resolve(outputDir),
        encoding: 'utf8',
        timeout: TYPST_COMPILE_TIMEOUT * 1000,
      }
    )
  })

  it('should fallback to default layout if resume has no layouts', async () => {
    vi.mocked(readResumeFile).mockReturnValue({
      resume: {
        // @ts-expect-error
        content: {},
        layouts: undefined,
      },
      validated: 'success',
    })

    mockPdfCompiler()

    const result = await buildResumeFile(resumePath, { logger })

    expect(execSpy).toHaveBeenCalledTimes(3)
    expect(result.outputs.length).toBeGreaterThan(0)
  })

  it('should only build the requested engine', async () => {
    const result = await buildResumeFile(resumePath, {
      pdf: false,
      engines: ['markdown'],
      logger,
    })

    expect(execSpy).not.toBeCalled()
    expect(result.outputs).toEqual([path.join(tempDir, 'resume.md')])
  })

  it('should build multiple requested engines', async () => {
    const result = await buildResumeFile(resumePath, {
      pdf: false,
      engines: ['markdown', 'html'],
      logger,
    })

    expect(result.outputs).toEqual([
      path.join(tempDir, 'resume.md'),
      path.join(tempDir, 'resume.html'),
    ])
  })

  it('should keep pdf names stable when selecting one of two pdf engines', async () => {
    vi.mocked(readResumeFile).mockReturnValue({
      resume: {
        // @ts-expect-error
        content: {},
        layouts: [
          { engine: 'latex', template: 'jake' },
          { engine: 'typst', template: 'jake' },
        ],
      },
      validated: 'success',
    })
    mockPdfCompiler()

    const result = await buildResumeFile(resumePath, {
      engines: ['latex'],
      logger,
    })

    // Both engines stay configured, so the filtered build keeps the
    // disambiguated name instead of reintroducing a plain `resume.pdf` that
    // would sit next to the previous full build's outputs.
    expect(result.outputs).toEqual([
      path.join(tempDir, 'resume.tex'),
      path.join(tempDir, 'resume.tex.pdf'),
    ])
    expect(execSpy).toHaveBeenCalledTimes(1)
  })

  it('should keep pdf names stable when selecting the only pdf engine', async () => {
    vi.mocked(readResumeFile).mockReturnValue({
      resume: {
        // @ts-expect-error
        content: {},
        layouts: [
          { engine: 'html', template: 'calm' },
          { engine: 'latex', template: 'jake' },
        ],
      },
      validated: 'success',
    })
    mockPdfCompiler()

    const result = await buildResumeFile(resumePath, {
      engines: ['latex'],
      logger,
    })

    // Only one PDF engine is configured, so the plain name is the stable one
    // whether or not `--engine` narrows the build.
    expect(result.outputs).toEqual([
      path.join(tempDir, 'resume.tex'),
      path.join(tempDir, 'resume.pdf'),
    ])
  })

  it('should throw when no layout matches the requested engines', async () => {
    vi.mocked(readResumeFile).mockReturnValue({
      resume: {
        // @ts-expect-error
        content: {},
        layouts: [{ engine: 'latex', template: 'jake' }],
      },
      validated: 'success',
    })

    await expect(
      buildResumeFile(resumePath, { pdf: false, engines: ['typst'], logger })
    ).rejects.toMatchObject({ code: 'NO_MATCHING_LAYOUT' })

    expect(execSpy).not.toBeCalled()
  })

  it('should ignore unknown engines when filtering', async () => {
    vi.mocked(readResumeFile).mockReturnValue({
      resume: {
        // @ts-expect-error
        content: {},
        layouts: [
          { engine: 'unknown', template: 'jake' },
          { engine: 'markdown' },
        ],
      },
      validated: 'success',
    })

    const result = await buildResumeFile(resumePath, {
      pdf: false,
      engines: ['markdown', 'html'],
      logger,
    })

    expect(result.outputs).toEqual([path.join(tempDir, 'resume.md')])
  })

  it('should record a failure when generating a source file fails', async () => {
    const writeSpy = vi.spyOn(fs, 'writeFileSync').mockImplementation(() => {
      throw new Error('Write error')
    })

    const result = await buildResumeFile(resumePath, { logger })

    expect(result.outputs).toHaveLength(0)
    expect(result.failures.length).toBeGreaterThan(0)
    expect(result.failures[0]?.error).toBeInstanceOf(YAMLResumeError)

    writeSpy.mockRestore()
  })

  it('should create output directory if it does not exist', async () => {
    const outputDir = path.join(tempDir, 'nested', 'non-existent-dir')

    await buildResumeFile(resumePath, { pdf: false, output: outputDir, logger })

    expect(fs.existsSync(outputDir)).toBe(true)
  })

  it('should continue building when schema validation fails', async () => {
    vi.mocked(readResumeFile).mockReturnValue({
      // @ts-expect-error
      resume: {
        content: {
          basics: { name: 'A' },
        },
        layouts: [{ engine: 'docx', template: 'banking' }],
      },
      validated: 'failed',
      errors: [
        {
          message: 'String must contain at least 2 character(s)',
          line: 1,
          column: 1,
          path: ['content', 'basics', 'name'],
        },
      ],
    })

    const result = await buildResumeFile(resumePath, { logger })

    expect(result.outputs).toHaveLength(1)
    expect(logger.warn).toHaveBeenCalled()
  })

  describe('profile image', () => {
    function mockImageResume(
      image: string,
      layouts: Resume['layouts'] = [{ engine: 'markdown' }]
    ) {
      vi.mocked(readResumeFile).mockReturnValue({
        resume: {
          // @ts-expect-error
          content: { basics: { name: 'John Doe', image } },
          layouts,
        },
        validated: 'success',
      })
    }

    function listImages(dir: string) {
      return fs.readdirSync(dir).filter((file) => file.startsWith('image-'))
    }

    it('should copy a local image into the output directory', async () => {
      fs.copyFileSync(
        getFixture(__dirname, 'avatar.png'),
        path.join(tempDir, 'avatar.png')
      )
      mockImageResume('avatar.png')
      const output = path.join(tempDir, 'out')

      const result = await buildResumeFile(resumePath, { output, logger })

      expect(result.failures).toEqual([])
      expect(result.imagePath).toBe(path.join(tempDir, 'avatar.png'))
      expect(listImages(output)).toEqual([
        expect.stringMatching(/^image-[0-9a-f]{8}\.png$/),
      ])
      expect(logger.warn).not.toHaveBeenCalled()
    })

    it('should warn and build without a missing image', async () => {
      mockImageResume('missing.png')

      const result = await buildResumeFile(resumePath, { logger })

      expect(result.outputs).toHaveLength(1)
      expect(result.imagePath).toBe(path.join(tempDir, 'missing.png'))
      expect(logger.warn).toHaveBeenCalledWith(
        `Image not found: ${path.join(tempDir, 'missing.png')} Building without the profile image.`
      )
    })

    it('should not load the image when no layout shows it', async () => {
      fs.copyFileSync(
        getFixture(__dirname, 'avatar.png'),
        path.join(tempDir, 'avatar.png')
      )
      mockImageResume('avatar.png', [
        { engine: 'markdown', advanced: { showImage: false } },
      ])

      const result = await buildResumeFile(resumePath, { logger })

      expect(result.imagePath).toBe(path.join(tempDir, 'avatar.png'))
      expect(listImages(tempDir)).toEqual([])
    })

    it('should ignore image values that are not strings', async () => {
      // @ts-expect-error an unvalidated resume may hold any value
      mockImageResume(42)

      const result = await buildResumeFile(resumePath, { logger })

      expect(result.failures).toEqual([])
      expect(result.imagePath).toBeUndefined()
      expect(logger.warn).not.toHaveBeenCalled()
    })

    it('should not watch an image path that is a directory', async () => {
      fs.mkdirSync(path.join(tempDir, 'images'))
      mockImageResume('images')

      const result = await buildResumeFile(resumePath, { logger })

      expect(result.imagePath).toBeUndefined()
      expect(logger.warn).toHaveBeenCalledWith(
        expect.stringContaining('Image not found')
      )
    })

    it('should download a remote image', async () => {
      const png = fs.readFileSync(getFixture(__dirname, 'avatar.png'))
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(png)))
      mockImageResume('https://example.com/avatar.png')

      try {
        const result = await buildResumeFile(resumePath, { logger })

        expect(result.imagePath).toBeUndefined()
        expect(listImages(tempDir)).toHaveLength(1)
      } finally {
        vi.unstubAllGlobals()
      }
    })
  })

  it('should warn when a layout accent color has low contrast on white', async () => {
    vi.mocked(readResumeFile).mockReturnValue({
      resume: {
        // @ts-expect-error
        content: {},
        layouts: [
          {
            engine: 'latex',
            template: 'moderncv-banking',
            theme: { colors: { accent: '#FFFF00' } },
          },
        ],
      },
      validated: 'success',
    })

    await buildResumeFile(resumePath, { pdf: false, logger })

    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining('low contrast')
    )
  })

  it('should not warn when accent colors have enough contrast', async () => {
    vi.mocked(readResumeFile).mockReturnValue({
      resume: {
        // @ts-expect-error
        content: {},
        layouts: [
          {
            engine: 'latex',
            template: 'moderncv-banking',
            theme: { colors: { accent: 'blue' } },
          },
          { engine: 'docx', theme: { colors: { accent: '#000000' } } },
          { engine: 'markdown' },
        ],
      },
      validated: 'success',
    })

    await buildResumeFile(resumePath, { pdf: false, logger })

    expect(logger.warn).not.toHaveBeenCalled()
  })

  it('should skip the contrast warning for the dark vscode html template', async () => {
    vi.mocked(readResumeFile).mockReturnValue({
      resume: {
        // @ts-expect-error
        content: {},
        layouts: [
          {
            engine: 'html',
            template: 'vscode',
            theme: { colors: { accent: 'orange' } },
          },
        ],
      },
      validated: 'success',
    })

    await buildResumeFile(resumePath, { pdf: false, logger })

    expect(logger.warn).not.toHaveBeenCalled()
  })
})
