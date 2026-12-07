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
import { z } from 'zod'

import { joinNonEmptyString } from '@/utils'
import {
  EmailSchema,
  NameSchema,
  PhoneSchema,
  SizedStringSchema,
  SummarySchema,
  UrlSchema,
} from '../primitives'
import { nullifySchema } from '../utils'

/**
 * A zod schema for a headline.
 */
export const HeadlineSchema = SizedStringSchema('headline', 2, 128).meta({
  title: 'Headline',
  description: 'A short and catchy headline for your resume.',
  examples: [
    'Full-stack software engineer',
    'Data Scientist with a passion for Machine Learning',
    'Product Manager driving innovation',
  ],
})

/**
 * A zod schema for a profile image.
 *
 * The image can be a local path, resolved relative to the resume file, or an
 * http(s) URL. Supported image formats (PNG and JPEG) are detected from the
 * image content when the resume is built, so the value does not need a file
 * extension.
 */
export const ImageSchema = SizedStringSchema('image', 1, 1024)
  // spelled out without the `i` flag so the pattern survives in schema.json
  .regex(/^(?:[hH][tT][tT][pP][sS]?:\/\/|(?![a-zA-Z][a-zA-Z0-9+.-]+:))/, {
    message: 'image should be a local path or an http(s) URL.',
  })
  .meta({
    title: 'Image',
    description: joinNonEmptyString(
      [
        'A profile image (PNG or JPEG), either a path relative to the resume',
        'file or an http(s) URL.',
      ],
      ' '
    ),
    examples: [
      'avatar.png',
      'images/profile.jpg',
      'https://avatars.githubusercontent.com/u/1234567',
    ],
  })

/**
 * A zod schema for a basics item.
 */
export const BasicsItemSchema = z.object(
  {
    // required fields
    name: NameSchema('name').describe('Your personal name.'),

    // optional fields
    email: nullifySchema(EmailSchema),
    headline: nullifySchema(HeadlineSchema),
    image: nullifySchema(ImageSchema),
    phone: nullifySchema(PhoneSchema),
    summary: nullifySchema(SummarySchema),
    url: nullifySchema(UrlSchema),
  },
  {
    error: (issue) => {
      if (issue.input === undefined) {
        return {
          message: 'basics is required.',
        }
      }

      return {
        message: issue.message,
      }
    },
  }
)

/**
 * A zod schema for basics.
 */
export const BasicsSchema = z.object({
  basics: BasicsItemSchema.meta({
    title: 'Basics',
    description: joinNonEmptyString(
      [
        'The basics section contains your personal information,',
        'such as your name, email, phone number, and a brief summary.',
      ],
      ' '
    ),
  }),
})
