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
import type { Basics } from '@/models'
import {
  expectSchemaMetadata,
  getNullishTestCases,
  validateZodErrors,
} from '../zod'
import {
  BasicsItemSchema,
  BasicsSchema,
  HeadlineSchema,
  ImageSchema,
} from './basics'

describe('HeadlineSchema', () => {
  it('should have correct metadata', () => {
    expectSchemaMetadata(HeadlineSchema)
  })
})

describe('ImageSchema', () => {
  it('should have correct metadata', () => {
    expectSchemaMetadata(ImageSchema)
  })

  it('should accept local paths and http(s) URLs', () => {
    const tests = [
      'avatar.png',
      './images/avatar.jpg',
      '../avatar.jpeg',
      '/home/user/avatar.png',
      'C:\\Users\\me\\avatar.png',
      'http://example.com/avatar.png',
      'https://avatars.githubusercontent.com/u/1234567?v=4',
    ]

    for (const image of tests) {
      expect(ImageSchema.parse(image)).toBe(image)
    }
  })

  it('should reject unsupported URL schemes and invalid lengths', () => {
    const tests = [
      {
        image: 'ftp://example.com/avatar.png',
        error: 'image should be a local path or an http(s) URL.',
      },
      {
        image: 'data:image/png;base64,AAAA',
        error: 'image should be a local path or an http(s) URL.',
      },
      {
        image: '',
        error: 'image should be 1 characters or more.',
      },
      {
        image: 'a'.repeat(1025),
        error: 'image should be 1024 characters or less.',
      },
    ]

    for (const { image, error } of tests) {
      validateZodErrors(ImageSchema, image, { errors: [error] })
    }
  })
})

describe('BasicsSchema', () => {
  it('should have correct metadata', () => {
    expectSchemaMetadata(BasicsSchema.shape.basics)
  })

  const name = 'Name'

  const email = 'test@test.com'
  const headline = 'Headline'
  const image = 'avatar.png'
  const phone = '+1234567890'
  const summary = 'This is a summary with some text.'
  const url = 'https://www.google.com'

  it('should validate a basics object if it is valid', () => {
    const baseBasicsObject = {
      name,
    }

    const tests: Array<Basics> = [
      {
        basics: {
          ...baseBasicsObject,

          email,
          headline,
          image,
          phone,
          summary,
          url,
        },
      },
      ...getNullishTestCases(BasicsItemSchema, baseBasicsObject).map(
        (testCase) => ({
          basics: testCase,
        })
      ),
    ]

    for (const { basics } of tests) {
      expect(BasicsSchema.parse({ basics })).toStrictEqual({ basics })
    }
  })

  it('should throw an error if the basics are invalid', () => {
    const tests: Array<Basics & { error: object }> = [
      {
        basics: undefined,
        error: {
          errors: [],
          properties: {
            basics: {
              errors: ['basics is required.'],
            },
          },
        },
      },
      {
        // @ts-expect-error
        basics: 123,
        error: {
          errors: [],
          properties: {
            basics: {
              errors: ['Invalid input: expected object, received number'],
            },
          },
        },
      },
      {
        // @ts-expect-error
        basics: {
          // missing name
          phone,
          url,
        },
        error: {
          errors: [],
          properties: {
            basics: {
              errors: [],
              properties: {
                name: {
                  errors: ['name is required and must be a string.'],
                },
              },
            },
          },
        },
      },
    ]

    for (const { basics, error } of tests) {
      validateZodErrors(BasicsSchema, { basics }, error)
    }

    // test empty object as well
    validateZodErrors(
      BasicsSchema,
      // @ts-expect-error
      {},
      {
        errors: [],
        properties: {
          basics: {
            errors: ['basics is required.'],
          },
        },
      }
    )
  })
})
