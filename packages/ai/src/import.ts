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

import type { ModelMessage } from 'ai'

import { AIResumeError } from './errors'
import { parseImportedResume } from './parse'
import { buildImportPrompt } from './prompts/import'
import type {
  ImportAttachment,
  ImportMediaType,
  ImportResumeInput,
  ImportResumeOptions,
} from './types'
import { callLLMWithValidation, finalizeResumeDocument } from './utils'

const MEDIA_TYPE_EXTENSIONS: Record<ImportMediaType, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
}

/**
 * Derive a deterministic filename for an attachment, falling back to
 * `resume-page-<n>.<ext>` when none is provided.
 *
 * @param attachment - The attachment to name.
 * @param index - Zero-based position of the attachment in the message.
 * @returns The filename to send to the model.
 */
function attachmentFilename(
  attachment: ImportAttachment,
  index: number
): string {
  if (attachment.filename) {
    return attachment.filename
  }

  const extension = MEDIA_TYPE_EXTENSIONS[attachment.mediaType]

  return `resume-page-${index + 1}.${extension}`
}

/**
 * Build the multimodal user message for an import that carries attachments.
 *
 * @param prompt - The instruction text for the model.
 * @param attachments - The binary attachments to send as file parts.
 * @returns A user message with a text part followed by file parts.
 */
function buildAttachmentMessage(
  prompt: string,
  attachments: NonNullable<ImportResumeInput['attachments']>
): ModelMessage {
  return {
    role: 'user',
    content: [
      { type: 'text', text: prompt },
      ...attachments.map((attachment, index) => ({
        type: 'file' as const,
        data: attachment.data,
        mediaType: attachment.mediaType,
        filename: attachmentFilename(attachment, index),
      })),
    ],
  }
}

/**
 * Import a resume from a normalized source using an LLM.
 *
 * The source may carry extracted text, binary attachments (images, or scanned
 * documents), or both. Text-based sources are embedded into the prompt; media
 * sources are sent as file parts on a user message so multimodal models can
 * read them.
 *
 * The model output must be valid YAML with the YAMLResume document shape.
 * Import uses best-effort validation: missing fields and value-level schema
 * issues are preserved for later user-run validation. Structural failures are
 * retried up to `maxRetries` times.
 *
 * @param input - The normalized import source.
 * @param options - Import options.
 * @returns A raw YAML string representing the imported resume.
 * @throws {AIResumeError} When the input is invalid or import ultimately fails.
 */
export async function importResume(
  input: ImportResumeInput,
  options: ImportResumeOptions
): Promise<string> {
  const {
    withLayouts = true,
    withComments = true,
    language,
    ...aiOptions
  } = options

  const attachments = input.attachments ?? []
  const text = input.text?.trim() ?? ''

  if (!text && attachments.length === 0) {
    throw new AIResumeError(
      'INVALID_INPUT',
      'Cannot import a resume: provide text, at least one attachment, or both.'
    )
  }

  for (const attachment of attachments) {
    if (!Object.hasOwn(MEDIA_TYPE_EXTENSIONS, attachment.mediaType)) {
      throw new AIResumeError(
        'INVALID_INPUT',
        `Unsupported import media type: ${attachment.mediaType}`
      )
    }
  }

  const { system, prompt } = buildImportPrompt({
    language,
    text,
    attachmentCount: attachments.length,
  })

  return callLLMWithValidation(
    {
      ...aiOptions,
      system,
      prompt:
        attachments.length > 0
          ? [buildAttachmentMessage(prompt, attachments)]
          : prompt,
      parseResume: (text) => parseImportedResume(text, language),
      task: 'import a resume',
    },
    (_text, doc) => finalizeResumeDocument(doc, { withLayouts, withComments })
  )
}
