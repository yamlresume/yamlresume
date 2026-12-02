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

import { describe, expect, it } from 'vitest'
import { parseDocument } from 'yaml'

import { finalizeResumeDocument } from './finalize'

const resumeYaml = `content:
  basics:
    name: Jane Doe
    summary: A concise professional summary with enough characters.
  education:
    - institution: MIT
      area: Computer Science
      degree: Bachelor
locale:
  language: en
`

function parseFresh() {
  return parseDocument(resumeYaml)
}

describe(finalizeResumeDocument, () => {
  it('appends layouts and injects comments by default', () => {
    const result = finalizeResumeDocument(parseFresh())

    expect(result).toContain('layouts:')
    expect(result).toContain('engine: latex')
    expect(result).toContain('# yaml-language-server:')
    expect(result).toContain('Valid degree options:')
  })

  it('keeps comments but skips layouts when withLayouts is false', () => {
    const result = finalizeResumeDocument(parseFresh(), { withLayouts: false })

    expect(result).not.toContain('layouts:')
    expect(result).toContain('# yaml-language-server:')
  })

  it('keeps layouts but drops comments when withComments is false', () => {
    const result = finalizeResumeDocument(parseFresh(), { withComments: false })

    expect(result).toContain('layouts:')
    expect(result).not.toContain('# yaml-language-server:')
    expect(result).not.toContain('Valid degree options:')
  })

  it('strips model-emitted comments when withComments is false', () => {
    const withInner = resumeYaml.replace('content:', 'content:\n  # INNER')
    const doc = parseDocument(`# MODEL COMMENT\n${withInner}`)

    const result = finalizeResumeDocument(doc, {
      withLayouts: false,
      withComments: false,
    })

    expect(result).not.toContain('MODEL COMMENT')
    expect(result).not.toContain('# INNER')
  })

  it('omits the document start marker when withComments is false', () => {
    const doc = parseDocument(`---\n${resumeYaml}`)

    const result = finalizeResumeDocument(doc, {
      withLayouts: false,
      withComments: false,
    })

    expect(result.startsWith('---')).toBe(false)
  })
})
