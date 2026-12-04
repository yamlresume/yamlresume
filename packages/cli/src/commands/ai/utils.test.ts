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

import { parseRetryCount } from './utils'

describe(parseRetryCount, () => {
  it('parses non-negative integers', () => {
    expect(parseRetryCount('0')).toBe(0)
    expect(parseRetryCount('2')).toBe(2)
    expect(parseRetryCount('01')).toBe(1)
  })

  it('rejects malformed, negative, and non-integer values', () => {
    const values = ['', '-1', '1.9', '2junk', '1e3', 'Infinity']

    for (const value of values) {
      expect(() => parseRetryCount(value)).toThrow(
        'Retry count must be a non-negative integer.'
      )
    }
  })

  it('rejects unsafe integers', () => {
    expect(() => parseRetryCount('9007199254740992')).toThrow(
      'Retry count must be a non-negative safe integer.'
    )
  })
})
