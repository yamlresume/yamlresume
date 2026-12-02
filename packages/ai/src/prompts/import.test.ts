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

import { buildImportPrompt } from './import'

describe('buildImportPrompt', () => {
  it('requests extraction, not generation', () => {
    const { system, prompt } = buildImportPrompt({ attachmentCount: 1 })

    expect(system).toContain('extract')
    expect(system).toContain('Never invent')
    expect(prompt).toContain('Extract the resume')
  })

  it('describes a single file for one attachment and pages for many', () => {
    expect(buildImportPrompt({ attachmentCount: 1 }).prompt).toContain(
      'the attached file'
    )
    expect(buildImportPrompt({ attachmentCount: 2 }).prompt).toContain(
      'pages of the same resume'
    )
  })

  it('describes a text source when no attachments are present', () => {
    const { system, prompt } = buildImportPrompt({
      text: 'Jane Doe — Software Engineer',
      attachmentCount: 0,
    })

    expect(system).toContain('the source document')
    expect(prompt).toContain('Jane Doe — Software Engineer')
    expect(prompt).toContain('Source document text')
  })

  it('embeds source text only when provided', () => {
    const withText = buildImportPrompt({ text: 'hello', attachmentCount: 1 })
    const withoutText = buildImportPrompt({ attachmentCount: 1 })

    expect(withText.prompt).toContain('Source document text')
    expect(withoutText.prompt).not.toContain('Source document text')
  })

  it('honors a language override and otherwise infers the locale', () => {
    expect(
      buildImportPrompt({ language: 'zh-hans', attachmentCount: 1 }).prompt
    ).toContain("Use 'zh-hans' as locale.language.")
    expect(buildImportPrompt({ attachmentCount: 1 }).prompt).toContain(
      'Infer locale.language'
    )
  })

  it('permits an empty education list instead of inventing schools', () => {
    const { system } = buildImportPrompt({ attachmentCount: 1 })

    expect(system).toContain('education: []')
  })

  it('drops the keep-comments and required-basics rules', () => {
    const { system } = buildImportPrompt({ attachmentCount: 1 })

    expect(system).not.toContain('must be kept')
    expect(system).not.toContain(
      'content.basics must include: name, headline, phone, email, url, summary.'
    )
    expect(system).toContain('Do NOT emit YAML comments')
  })

  it('prescribes institution and area placeholders', () => {
    const { system } = buildImportPrompt({ attachmentCount: 1 })

    expect(system).toContain('Unknown Institution')
    expect(system).toContain('General Studies')
  })

  it('preserves partial entries for best-effort import', () => {
    const { system } = buildImportPrompt({ attachmentCount: 1 })

    expect(system).toContain('Preserve every identifiable source item')
    expect(system).toContain('Do not discard an entire entry or section')
    expect(system).not.toContain('omit the entire item')
  })

  it('preserves raw or empty degree and level values', () => {
    const { system } = buildImportPrompt({ attachmentCount: 1 })

    expect(system).toContain('original raw string')
    expect(system).toContain('emit an empty string')
    expect(system).not.toContain('closest matching degree')
    expect(system).not.toContain('use "Intermediate"')
  })

  it('emphasizes location and profile placement and project rich text fields', () => {
    const { system } = buildImportPrompt({ attachmentCount: 1 })

    expect(system).toContain('NEVER put location inside')
    expect(system).toContain('content.basics.location.')
    expect(system).toContain('just like content.profiles')
    expect(system).toContain('NEVER put profiles inside content.basics')
    expect(system).toContain(
      'basics.profiles to content.profiles, not content.basics.profiles'
    )
    expect(system).toContain(
      'Use content.projects[*].summary for detailed accomplishments and'
    )
    expect(system).toContain(
      'NEVER place lists, multiple paragraphs, links, bold, or italic text'
    )
    expect(system).toContain('in content.projects[*].description')
  })
})
