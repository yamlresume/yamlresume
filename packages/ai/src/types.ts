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

import type { LocaleLanguage } from '@yamlresume/core'
import type { LanguageModel } from 'ai'

export type { LocaleLanguage }

/**
 * Common options shared by AI resume operations.
 */
export interface AIOptions {
  /**
   * The Vercel AI SDK language model to use.
   */
  model: LanguageModel

  /**
   * Sampling temperature. Lower values produce more deterministic output.
   *
   * Some models only accept a temperature of 1.0.
   *
   * @default 1
   */
  temperature?: number

  /**
   * Maximum number of tokens to generate.
   *
   * @default 16384
   */
  maxOutputTokens?: number

  /**
   * Maximum number of retries when the generated output fails validation.
   *
   * @default 2
   */
  maxRetries?: number

  /**
   * Optional callback invoked with each text chunk streamed from the model.
   * When provided, the LLM response is streamed instead of returned all at once.
   *
   * @param chunk - The incremental text chunk from the model.
   */
  onChunk?: (chunk: string) => void
}

/**
 * Options for generating a new resume.
 */
export interface GenerateResumeOptions extends AIOptions {
  /**
   * Whether to append the default layouts block to the generated resume.
   *
   * @default true
   */
  withLayouts?: boolean

  /**
   * Whether to inject deterministic YAML comments (schema header, enum option
   * hints, date hints, etc.) into the generated resume.
   *
   * @default true
   */
  withComments?: boolean
}

/**
 * Options for translating an existing resume.
 */
export interface TranslateResumeOptions extends AIOptions {}

/**
 * Media types supported by resume import attachments.
 *
 * Only image types are supported for now; PDF and other visual formats may be
 * added later without changing the import API.
 */
export type ImportMediaType =
  | 'image/png'
  | 'image/jpeg'
  | 'image/webp'
  | 'image/gif'

/**
 * A single binary attachment (typically an image) to extract a resume from.
 *
 * Attachments are sent to the model as file parts, so the configured model must
 * accept the given media type.
 */
export interface ImportAttachment {
  /**
   * The raw bytes of the attachment.
   */
  data: Uint8Array

  /**
   * The IANA media type of the attachment.
   */
  mediaType: ImportMediaType

  /**
   * Optional filename hint passed to the model. When omitted, a deterministic
   * `resume-page-<n>.<ext>` name is derived from the media type.
   */
  filename?: string
}

/**
 * A normalized import source.
 *
 * The source may carry extracted text (for text-based formats), binary
 * attachments (for images or scanned documents), or both. At least one must be
 * provided. Keeping this shape stable lets callers add new formats without
 * changing the AI layer.
 */
export interface ImportResumeInput {
  /**
   * Plain text extracted from a text-based source, e.g. plain text, Markdown,
   * a DOCX body, or a PDF text layer.
   */
  text?: string

  /**
   * Binary attachments (images, or scanned documents) sent as file parts.
   */
  attachments?: ImportAttachment[]
}

/**
 * Options for importing a resume from another format.
 */
export interface ImportResumeOptions extends AIOptions {
  /**
   * Whether to append the default layouts block to the imported resume.
   *
   * @default true
   */
  withLayouts?: boolean

  /**
   * Whether to inject deterministic YAML comments into the imported resume.
   *
   * @default true
   */
  withComments?: boolean

  /**
   * Optional locale language override. When omitted, the model infers the
   * language from the resume content.
   */
  language?: LocaleLanguage
}
