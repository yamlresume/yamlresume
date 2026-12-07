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
import { tmpdir } from 'node:os'
import path from 'node:path'
import type { ConsolaInstance } from 'consola'
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  type MockInstance,
  vi,
} from 'vitest'
import yaml from 'yaml'
import {
  convertResumeAction,
  createProgram,
  inferOutputPath,
  rebaseImagePath,
  reportIssues,
} from './program'

vi.mock('consola', () => ({
  consola: {
    info: vi.fn(),
    log: vi.fn(),
    success: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}))

vi.mock('commander', () => {
  return {
    Command: class {
      name = vi.fn().mockReturnThis()
      description = vi.fn().mockReturnThis()
      version = vi.fn().mockReturnThis()
      argument = vi.fn().mockReturnThis()
      option = vi.fn().mockReturnThis()
      action = vi.fn().mockReturnThis()
    },
  }
})

/** A minimal RenderCV document that converts cleanly. */
const cleanSource = `
cv:
  name: John Doe
  headline: Software Engineer
  email: john@example.com
  location: Boston, MA
  sections:
    education:
      - institution: MIT
        area: Computer Science
        degree: BS
        start_date: 2016-09
        end_date: 2020-06
    experience:
      - company: Acme
        position: Engineer
        start_date: 2020-07
        highlights:
          - Built a distributed cache serving high traffic
`

describe(inferOutputPath, () => {
  it('replaces a .yaml extension with .yml', () => {
    expect(inferOutputPath('resume.yaml')).toBe('resume.yml')
  })

  it('replaces a .yml extension with .yml', () => {
    expect(inferOutputPath('resume.yml')).toBe('resume.yml')
  })

  it('is case-insensitive about the extension', () => {
    expect(inferOutputPath('resume.YAML')).toBe('resume.yml')
  })

  it('appends .yml when the input has another extension', () => {
    expect(inferOutputPath('resume.json')).toBe('resume.json.yml')
    expect(inferOutputPath('resume')).toBe('resume.yml')
  })

  it('keeps the directory', () => {
    expect(inferOutputPath('/tmp/cvs/resume.yaml')).toBe('/tmp/cvs/resume.yml')
  })
})

describe(reportIssues, () => {
  let infoSpy: MockInstance
  let warnSpy: MockInstance
  let logSpy: MockInstance

  beforeEach(async () => {
    const { consola } = await import('consola')
    infoSpy = vi.spyOn(
      consola as unknown as ConsolaInstance,
      'success' as never
    )
    warnSpy = vi.spyOn(consola as unknown as ConsolaInstance, 'warn' as never)
    logSpy = vi.spyOn(consola as unknown as ConsolaInstance, 'log' as never)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('reports a clean conversion', () => {
    reportIssues([])

    expect(infoSpy).toHaveBeenCalled()
    expect(warnSpy).not.toHaveBeenCalled()
  })

  it('reports the count and each issue path', () => {
    reportIssues([
      { kind: 'section-dropped', path: 'cv.sections.patents', message: 'gone' },
    ])

    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('1 item needs')
    )
    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining('patents'))
  })

  it('pluralizes the count', () => {
    reportIssues([
      { kind: 'section-dropped', path: 'a', message: 'x' },
      { kind: 'section-dropped', path: 'b', message: 'y' },
    ])

    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('2 items'))
  })
})

describe(rebaseImagePath, () => {
  it('should rebase relative paths onto the output directory', () => {
    expect(rebaseImagePath('me.jpg', '/a/in.yml', '/a/out.yml')).toBe('me.jpg')
    expect(rebaseImagePath('img/me.jpg', '/a/in.yml', '/a/b/out.yml')).toBe(
      '../img/me.jpg'
    )
  })

  it('should keep urls and absolute paths', () => {
    const absolute = path.resolve('/img/me.jpg')
    const tests = ['https://example.com/me.jpg', absolute]

    for (const image of tests) {
      expect(rebaseImagePath(image, '/a/in.yml', '/b/out.yml')).toBe(image)
    }
  })
})

describe(convertResumeAction, () => {
  let dir: string
  let inputPath: string
  let outputPath: string

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(tmpdir(), 'rendercv2yamlresume-'))
    inputPath = path.join(dir, 'resume.yaml')
    outputPath = path.join(dir, 'out.yml')
    fs.writeFileSync(inputPath, cleanSource, 'utf8')
  })

  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true })
    vi.restoreAllMocks()
  })

  it('writes a valid YAMLResume file', async () => {
    const code = await convertResumeAction(inputPath, outputPath)

    expect(code).toBe(0)
    expect(fs.existsSync(outputPath)).toBe(true)

    const written = yaml.parse(fs.readFileSync(outputPath, 'utf8'))

    expect(written.content.basics.name).toBe('John Doe')
    expect(written.content.education).toHaveLength(1)
    expect(written.content.work).toHaveLength(1)
  })

  it('writes the schema hint and a provenance comment', async () => {
    await convertResumeAction(inputPath, outputPath)

    const text = fs.readFileSync(outputPath, 'utf8')

    expect(text).toContain(
      '# yaml-language-server: $schema=https://yamlresume.dev/schema.json'
    )
    expect(text).toContain('rendercv2yamlresume')
  })

  it('infers the output path when none is given', async () => {
    const code = await convertResumeAction(inputPath)

    expect(code).toBe(0)
    expect(fs.existsSync(path.join(dir, 'resume.yml'))).toBe(true)
  })

  it('rebases the photo path onto the output directory', async () => {
    fs.writeFileSync(
      inputPath,
      cleanSource.replace(
        '  name: John Doe',
        '  name: John Doe\n  photo: me.jpg'
      ),
      'utf8'
    )
    const nested = path.join(dir, 'nested', 'out.yml')

    const code = await convertResumeAction(inputPath, nested)
    const written = yaml.parse(fs.readFileSync(nested, 'utf8'))

    expect(code).toBe(0)
    expect(written.content.basics.image).toBe('../me.jpg')
  })

  it('creates a missing output directory', async () => {
    const nested = path.join(dir, 'nested', 'deep', 'out.yml')
    const code = await convertResumeAction(inputPath, nested)

    expect(code).toBe(0)
    expect(fs.existsSync(nested)).toBe(true)
  })

  it('fails when the input file does not exist', async () => {
    const code = await convertResumeAction(path.join(dir, 'nope.yaml'))

    expect(code).toBe(1)
  })

  it('fails on invalid YAML', async () => {
    fs.writeFileSync(inputPath, 'cv: [unclosed', 'utf8')

    const code = await convertResumeAction(inputPath, outputPath)

    expect(code).toBe(1)
    expect(fs.existsSync(outputPath)).toBe(false)
  })

  it('fails when the file is empty', async () => {
    fs.writeFileSync(inputPath, '', 'utf8')

    const code = await convertResumeAction(inputPath, outputPath)

    expect(code).toBe(1)
  })

  it('fails when there is no cv block', async () => {
    fs.writeFileSync(inputPath, 'design:\n  theme: classic\n', 'utf8')

    const code = await convertResumeAction(inputPath, outputPath)

    expect(code).toBe(1)
    expect(fs.existsSync(outputPath)).toBe(false)
  })

  it('stops with a warning for an unsupported locale even with --force', async () => {
    fs.writeFileSync(
      inputPath,
      'cv:\n  name: John Doe\n  sections:\n    education: []\nlocale:\n  language: korean\n',
      'utf8'
    )
    const { consola } = await import('consola')
    const warnSpy = vi.spyOn(
      consola as unknown as ConsolaInstance,
      'warn' as never
    )

    const code = await convertResumeAction(inputPath, outputPath, {
      force: true,
    })

    expect(code).toBe(1)
    expect(fs.existsSync(outputPath)).toBe(false)
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('Locale "korean" is not supported by YAMLResume')
    )
  })

  it('reports unexpected conversion errors without writing', async () => {
    fs.writeFileSync(
      inputPath,
      'cv:\n  name: John Doe\n  sections:\n    skills:\n      - null\n',
      'utf8'
    )
    const { consola } = await import('consola')
    const errorSpy = vi.spyOn(
      consola as unknown as ConsolaInstance,
      'error' as never
    )

    const code = await convertResumeAction(inputPath, outputPath)

    expect(code).toBe(1)
    expect(fs.existsSync(outputPath)).toBe(false)
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining('Conversion failed:')
    )
  })

  it('refuses to write when the result fails validation', async () => {
    // A one-character name fails YAMLResume's minimum name length.
    fs.writeFileSync(
      inputPath,
      'cv:\n  name: A\n  sections:\n    education: []\n',
      'utf8'
    )
    const { consola } = await import('consola')
    const errorSpy = vi.spyOn(
      consola as unknown as ConsolaInstance,
      'error' as never
    )
    const logSpy = vi.spyOn(
      consola as unknown as ConsolaInstance,
      'log' as never
    )

    const code = await convertResumeAction(inputPath, outputPath)

    expect(code).toBe(1)
    expect(fs.existsSync(outputPath)).toBe(false)
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining('does not validate')
    )
    expect(logSpy).toHaveBeenCalledWith(
      expect.stringContaining('content.basics.name')
    )
  })

  it('writes anyway when --force is given', async () => {
    fs.writeFileSync(
      inputPath,
      'cv:\n  name: A\n  sections:\n    education: []\n',
      'utf8'
    )

    const code = await convertResumeAction(inputPath, outputPath, {
      force: true,
    })

    expect(code).toBe(0)
    expect(fs.existsSync(outputPath)).toBe(true)
  })

  it('rejects an inferred output path identical to the input', async () => {
    const samePath = path.join(dir, 'resume.yml')
    fs.writeFileSync(samePath, cleanSource, 'utf8')

    const code = await convertResumeAction(samePath)

    expect(code).toBe(1)
    expect(fs.readFileSync(samePath, 'utf8')).toBe(cleanSource)
  })

  it('rejects an explicitly identical output path', async () => {
    const original = fs.readFileSync(inputPath, 'utf8')

    const code = await convertResumeAction(inputPath, inputPath)

    expect(code).toBe(1)
    expect(fs.readFileSync(inputPath, 'utf8')).toBe(original)
  })

  it('overwrites an identical input path only with --force', async () => {
    const samePath = path.join(dir, 'resume.yml')
    fs.writeFileSync(samePath, cleanSource, 'utf8')

    const code = await convertResumeAction(samePath, samePath, { force: true })

    expect(code).toBe(0)
    expect(fs.readFileSync(samePath, 'utf8')).toContain(
      'This resume was converted from a RenderCV file'
    )
  })

  it('reports sections it had to drop', async () => {
    fs.writeFileSync(
      inputPath,
      `${cleanSource}\n    patents:\n      - number: US123\n`,
      'utf8'
    )
    const { consola } = await import('consola')
    const warnSpy = vi.spyOn(
      consola as unknown as ConsolaInstance,
      'warn' as never
    )

    const code = await convertResumeAction(inputPath, outputPath)

    expect(code).toBe(0)
    expect(warnSpy).toHaveBeenCalled()
  })
})

describe(createProgram, () => {
  it('builds a command with the expected options', () => {
    const program = createProgram() as unknown as {
      name: MockInstance
      argument: MockInstance
      option: MockInstance
    }

    expect(program.name).toHaveBeenCalledWith('rendercv2yamlresume')
    expect(program.argument).toHaveBeenCalledTimes(2)
    expect(program.option).toHaveBeenCalledTimes(1)
    expect(program.option).toHaveBeenCalledWith(
      '-f, --force',
      expect.any(String)
    )
  })

  it('wires the action to the converter and sets the exit code', async () => {
    const program = createProgram() as unknown as { action: MockInstance }
    const handler = program.action.mock.calls[0]?.[0] as (
      input: string,
      output: string,
      options: Record<string, unknown>
    ) => Promise<void>

    expect(handler).toBeTypeOf('function')

    const dir = fs.mkdtempSync(path.join(tmpdir(), 'rendercv2yamlresume-act-'))
    const inputPath = path.join(dir, 'resume.yaml')
    fs.writeFileSync(inputPath, cleanSource, 'utf8')

    const previous = process.exitCode

    try {
      await handler(inputPath, path.join(dir, 'out.yml'), {})
      expect(process.exitCode).toBe(0)
    } finally {
      process.exitCode = previous
      fs.rmSync(dir, { recursive: true, force: true })
    }
  })
})
