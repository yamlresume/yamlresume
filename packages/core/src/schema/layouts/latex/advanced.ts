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
import { LatexFontspecNumbersOptionSchema } from '../../primitives'
import { nullifySchema } from '../../utils'

/**
 * A zod schema for validating some advanced latex configuration.
 *
 * Validates some advanced latex settings including font specification options
 * like number styling.
 */
export const LatexAdvancedSchema = z.object({
  advanced: z
    .object({
      fontspec: z
        .object({
          numbers: nullifySchema(LatexFontspecNumbersOptionSchema),
        })
        .nullish(),
      showIcons: z.boolean().default(true),
      showImage: z.boolean().default(true),
      showUrls: z.boolean().default(true),
    })
    .nullish()
    .meta({
      title: 'Advanced',
      description: joinNonEmptyString(
        [
          'The Advanced section contains advanced latex settings,',
          'including fontspec package configurations.',
        ],
        ' '
      ),
    }),
})
