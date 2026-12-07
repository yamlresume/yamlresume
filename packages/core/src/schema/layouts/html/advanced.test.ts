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

import { expectSchemaMetadata } from '../../zod'
import { HtmlAdvancedSchema } from './advanced'

describe('HtmlAdvancedSchema', () => {
  it('should have correct metadata', () => {
    expectSchemaMetadata(HtmlAdvancedSchema.shape.advanced)
  })

  it('should validate HTML advanced settings if it is valid', () => {
    const tests = [
      {},
      {
        advanced: {},
      },
      {
        advanced: {
          showAnchors: true,
          showIcons: true,
        },
      },
      {
        advanced: {
          showAnchors: false,
          showIcons: false,
          showImage: false,
        },
      },
    ]

    for (const html of tests) {
      const parsed = HtmlAdvancedSchema.parse(html)
      if (html.advanced) {
        expect(parsed.advanced.showAnchors).toBe(
          html.advanced.showAnchors !== undefined
            ? html.advanced.showAnchors
            : true
        )
        expect(parsed.advanced.showIcons).toBe(
          html.advanced.showIcons !== undefined ? html.advanced.showIcons : true
        )
        expect(parsed.advanced.showImage).toBe(html.advanced.showImage ?? true)
      }
    }
  })
})
