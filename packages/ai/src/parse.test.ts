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

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import yaml, { Document } from 'yaml'

import { AIResumeError } from './errors'
import { parseGeneratedResume, parseImportedResume } from './parse'
import sampleResume from './resources/resume.yml'

describe(parseGeneratedResume, () => {
  const validYaml = sampleResume

  let parseSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    parseSpy = vi.spyOn(yaml, 'parseDocument')
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('parses and validates a clean YAML string', () => {
    const { resume } = parseGeneratedResume(validYaml)

    expect(resume.content.basics.name).toBeTypeOf('string')
    expect(resume.locale?.language).toBe('en')
  })

  it('returns the parsed YAML document', () => {
    const { doc } = parseGeneratedResume(validYaml)

    expect(doc).toBeInstanceOf(Document)
    expect(doc.toString()).toContain('content:')
  })

  it('extracts YAML from markdown code fences', () => {
    const fenced = `\`\`\`yaml\n${validYaml}\n\`\`\``
    const { resume } = parseGeneratedResume(fenced)

    expect(resume.content.basics.name).toBeTypeOf('string')
  })

  it('throws a validation error for invalid YAML syntax', () => {
    expect(() => parseGeneratedResume('not: valid: yaml: [')).toThrow(
      AIResumeError
    )
  })

  it('includes the original error as cause when YAML parsing fails', () => {
    const parseError = new Error('parse failed')
    parseSpy.mockImplementation(() => {
      throw parseError
    })

    expect(() => parseGeneratedResume(validYaml)).toThrow(
      new AIResumeError(
        'VALIDATION_FAILED',
        'Failed to parse generated YAML: parse failed',
        parseError
      )
    )
  })

  it('throws a validation error for YAML that fails the schema', () => {
    expect(() => parseGeneratedResume('content: {}')).toThrow(AIResumeError)
  })

  it('handles YAML parse failures that are not Error instances', () => {
    parseSpy.mockImplementation(() => {
      throw 'parse exploded'
    })

    expect(() => parseGeneratedResume(validYaml)).toThrow(AIResumeError)
  })

  it('throws a validation error when converting parsed YAML fails', () => {
    const doc = yaml.parseDocument(validYaml)
    vi.spyOn(doc, 'toJS').mockImplementation(() => {
      throw new Error('conversion failed')
    })
    parseSpy.mockReturnValue(doc)

    expect(() => parseGeneratedResume(validYaml)).toThrow(
      new AIResumeError(
        'VALIDATION_FAILED',
        'Failed to convert parsed YAML to JavaScript: conversion failed',
        new Error('conversion failed')
      )
    )
  })

  it('handles YAML conversion failures that are not Error instances', () => {
    const doc = yaml.parseDocument(validYaml)
    vi.spyOn(doc, 'toJS').mockImplementation(() => {
      throw 'conversion exploded'
    })
    parseSpy.mockReturnValue(doc)

    expect(() => parseGeneratedResume(validYaml)).toThrow(AIResumeError)
  })
})

describe(parseImportedResume, () => {
  it('preserves raw and empty degree and skill level strings', () => {
    const { doc } = parseImportedResume(`content:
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
`)

    expect(doc.getIn(['content', 'education', 0, 'degree'])).toBe(
      'Bachelor of Science'
    )
    expect(doc.getIn(['content', 'education', 1, 'degree'])).toBe('')
    expect(doc.getIn(['content', 'skills', 0, 'level'])).toBe('')
  })

  it('preserves missing fields and value-level schema issues', () => {
    const { doc } = parseImportedResume(`content:
  basics:
    name: J
    email: not-an-email
  education:
    - institution: MIT
      startDate: not-a-date
  work:
    - name: Acme
`)

    expect(doc.toJS()).toMatchObject({
      content: {
        basics: { name: 'J', email: 'not-an-email' },
        education: [{ institution: 'MIT', startDate: 'not-a-date' }],
        work: [{ name: 'Acme' }],
      },
    })
  })

  it('moves profiles out of basics and merges duplicate profile lists', () => {
    const nestedOnly = parseImportedResume(`content:
  basics:
    name: Jane Doe
    profiles:
      - network: GitHub
        username: janedoe
  education: []
`)

    expect(nestedOnly.doc.toJS().content).toMatchObject({
      basics: { name: 'Jane Doe' },
      profiles: [{ network: 'GitHub', username: 'janedoe' }],
    })
    expect(nestedOnly.doc.toJS().content.basics).not.toHaveProperty('profiles')

    const merged = parseImportedResume(`content:
  basics:
    name: Jane Doe
    profiles:
      - network: GitHub
        username: janedoe
  profiles:
    - network: LinkedIn
      username: jane-doe
  education: []
`)

    expect(merged.doc.toJS().content.profiles).toEqual([
      { network: 'LinkedIn', username: 'jane-doe' },
      { network: 'GitHub', username: 'janedoe' },
    ])
    expect(merged.doc.toJS().content.basics).not.toHaveProperty('profiles')
  })

  it('moves rich project descriptions into summary and preserves plain text', () => {
    const { doc } = parseImportedResume(`content:
  basics:
    name: Jane Doe
  education: []
  projects:
    - name: Rich Project
      description: |-
        - Built the API
        - Improved reliability
    - name: Existing Summary
      summary: Led the project.
      description: "**Reduced** latency.\\n\\n[Details](https://example.com/details)"
    - name: Plain Project
      description: A small command-line utility.
`)

    const projects = doc.toJS().content.projects
    expect(projects[0]).toEqual({
      name: 'Rich Project',
      summary: '- Built the API\n- Improved reliability',
    })
    expect(projects[1]).toEqual({
      name: 'Existing Summary',
      summary:
        'Led the project.\n\n**Reduced** latency.\n\n[Details](https://example.com/details)',
    })
    expect(projects[2]).toEqual({
      name: 'Plain Project',
      description: 'A small command-line utility.',
    })
  })

  it('replaces blank project summaries with rich descriptions', () => {
    const { doc } = parseImportedResume(`content:
  basics:
    name: Jane Doe
  education: []
  projects:
    - name: Rich Project
      summary: '   '
      description: |
        Detailed project context.
    - name: Null Summary
      summary: null
      description: |-
        - Added exports
`)

    expect(doc.toJS().content.projects).toEqual([
      { name: 'Rich Project', summary: 'Detailed project context.\n' },
      { name: 'Null Summary', summary: '- Added exports' },
    ])
  })

  it('preserves conflicting malformed nested profiles without data loss', () => {
    const { doc } = parseImportedResume(`content:
  basics:
    name: Jane Doe
    profiles: invalid
  profiles:
    - network: GitHub
      username: janedoe
  education: []
`)

    expect(doc.toJS().content.basics.profiles).toBe('invalid')
    expect(doc.toJS().content.profiles).toEqual([
      { network: 'GitHub', username: 'janedoe' },
    ])
  })

  it('leaves malformed profile and project fields for validation', () => {
    const sources = [
      `content:
  basics:
    name: Jane Doe
    profiles:
      - network: GitHub
        username: janedoe
  profiles: invalid
  education: []
`,
      `content:
  basics:
    name: Jane Doe
  education: []
  projects: [null]
`,
      `content:
  basics:
    name: Jane Doe
  education: []
  projects:
    - name: Invalid Description
      description: [invalid]
`,
      `content:
  basics:
    name: Jane Doe
  education: []
  projects:
    - name: Invalid Summary
      summary: { invalid: true }
      description: |-
        - Rich description
`,
    ]

    for (const source of sources) {
      expect(() => parseImportedResume(source)).toThrow(AIResumeError)
    }
  })

  it('rejects an unsupported inferred locale', () => {
    expect(() =>
      parseImportedResume(`content:
  basics:
    name: Jane Doe
  education: []
locale:
  language: ko
`)
    ).toThrow(
      expect.objectContaining({
        code: 'UNSUPPORTED_LANGUAGE',
      })
    )
  })

  it('applies an explicit locale override to the validated document', () => {
    const sources = [
      `content:
  basics:
    name: Jane Doe
  education: []
`,
      `content:
  basics:
    name: Jane Doe
  education: []
locale:
  language: ko
`,
      `content:
  basics:
    name: Jane Doe
  education: []
locale: null
`,
    ]

    for (const source of sources) {
      const { doc } = parseImportedResume(source, 'en')
      expect(doc.toJS()).toMatchObject({ locale: { language: 'en' } })
    }
  })

  it('still rejects unrelated schema errors', () => {
    expect(() => parseImportedResume('content: {}')).toThrow(AIResumeError)
    expect(() =>
      parseImportedResume(
        `content:
  basics:
    name: Jane Doe
  education: []
locale: en
`,
        'zh-hans'
      )
    ).toThrow(AIResumeError)
  })

  it('rejects non-object resume documents', () => {
    for (const source of ['plain text', 'content: []']) {
      expect(() => parseImportedResume(source)).toThrow(AIResumeError)
    }
    expect(() => parseImportedResume('plain text', 'en')).toThrow(AIResumeError)
  })

  it('rejects malformed education and skill entries', () => {
    expect(() =>
      parseImportedResume(`content:
  basics:
    name: Jane Doe
  education: [null]
  skills: [null]
`)
    ).toThrow(AIResumeError)
  })
})
