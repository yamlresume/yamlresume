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

import {
  appendResumeLayouts,
  clearComments,
  injectResumeComments,
} from '@yamlresume/core'
import type { Document } from 'yaml'

/**
 * Options for turning a parsed resume document into its final YAML string.
 */
export interface FinalizeResumeOptions {
  /**
   * Whether to append the default layouts block.
   *
   * @default true
   */
  withLayouts?: boolean

  /**
   * Whether to inject deterministic YAML comments.
   *
   * @default true
   */
  withComments?: boolean
}

/**
 * Turn a parsed YAMLResume document into its final YAML string.
 *
 * @param doc - The parsed YAML document.
 * @param options - Layout and comment options.
 * @returns The final YAML string.
 */
export function finalizeResumeDocument(
  doc: Document,
  options: FinalizeResumeOptions = {}
): string {
  const { withLayouts = true, withComments = true } = options

  const finalDoc = withLayouts ? appendResumeLayouts(doc) : doc

  if (withComments) {
    return injectResumeComments(finalDoc)
  }

  clearComments(finalDoc)
  clearComments(finalDoc.contents)
  finalDoc.directives.docStart = null
  return finalDoc.toString()
}
