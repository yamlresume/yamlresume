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

import { buildResumeSchemaRules } from './schema-rules'

describe(buildResumeSchemaRules, () => {
  it('defaults to keeping comments and requiring every basics field', () => {
    const rules = buildResumeSchemaRules()

    expect(rules).toContain('must be kept')
    expect(rules).toContain('content.basics must include')
  })

  it('can drop the keep-comments and required-basics rules', () => {
    const rules = buildResumeSchemaRules({
      keepComments: false,
      requireBasicsFields: false,
    })

    expect(rules).toContain('Do NOT emit YAML comments')
    expect(rules).not.toContain('must be kept')
    expect(rules).toContain('content.basics requires only name')
  })

  it('describes the YAMLResume schema rules', () => {
    const rules = buildResumeSchemaRules()

    expect(rules).toContain('YAMLResume format')
    expect(rules).toContain('Top-level keys: content, locale')
    expect(rules).toContain('content.education[*].degree must be one of')
    expect(rules).toContain('NEVER put location inside')
    expect(rules).toContain('content.basics.location.')
    expect(rules).toContain('NEVER put profiles inside content.basics')
    expect(rules).toContain('Only summary fields may contain rich text')
    expect(rules).toContain(
      'Use content.projects[*].summary for detailed accomplishments'
    )
    expect(rules).toContain('locale.language must be the requested locale code')
  })
})
