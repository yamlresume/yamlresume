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

import fs from 'node:fs'
import path from 'node:path'
import {
  getModelFromEnv,
  type ImportAttachment,
  type ImportMediaType,
  type ImportResumeInput,
  importResume,
} from '@yamlresume/ai'
import {
  getErrorMessage,
  joinNonEmptyString,
  type LocaleLanguage,
  type Logger,
  ResumeSchema,
  toCodeBlock,
  YAMLResumeError,
} from '@yamlresume/core'

import { validateLocaleLanguage } from './generate'
import { validateResume } from './read'

/**
 * Maximum accepted size for a binary import attachment (20 MiB).
 */
export const MAX_IMPORT_ATTACHMENT_BYTES = 20 * 1024 * 1024

/**
 * Human-readable list of supported import input formats.
 *
 * Only images are supported for now; text, DOCX, and PDF extraction are
 * planned for a later phase.
 */
export const SUPPORTED_IMPORT_FORMATS = 'png, jpg, jpeg, webp, gif'

/**
 * Options for importing a resume from another format.
 */
export interface ImportResumeFileOptions {
  // Optional model override for the AI provider.
  model?: string
  // Optional base URL for the AI service.
  baseURL?: string
  // Optional maximum number of retries for AI import.
  maxRetries?: number
  // Optional callback function to handle chunks of imported content.
  onChunk?: (chunk: string) => void
  // Optional logger for progress messages.
  logger?: Logger
  // Optional locale language override. Inferred from the resume when omitted.
  language?: string
  // Whether to append the default layouts block.
  withLayouts?: boolean
  // Whether to inject deterministic YAML comments.
  withComments?: boolean
}

/**
 * Detect the media type of an image from its magic bytes.
 *
 * @param data - The raw image bytes.
 * @returns The detected media type, or undefined when unsupported.
 */
export function detectImageMediaType(
  data: Uint8Array
): ImportMediaType | undefined {
  if (
    data.length >= 8 &&
    data[0] === 0x89 &&
    data[1] === 0x50 &&
    data[2] === 0x4e &&
    data[3] === 0x47 &&
    data[4] === 0x0d &&
    data[5] === 0x0a &&
    data[6] === 0x1a &&
    data[7] === 0x0a
  ) {
    return 'image/png'
  }

  if (
    data.length >= 3 &&
    data[0] === 0xff &&
    data[1] === 0xd8 &&
    data[2] === 0xff
  ) {
    return 'image/jpeg'
  }

  if (
    data.length >= 6 &&
    data[0] === 0x47 &&
    data[1] === 0x49 &&
    data[2] === 0x46 &&
    data[3] === 0x38
  ) {
    return 'image/gif'
  }

  if (
    data.length >= 12 &&
    data[0] === 0x52 &&
    data[1] === 0x49 &&
    data[2] === 0x46 &&
    data[3] === 0x46 &&
    data[8] === 0x57 &&
    data[9] === 0x45 &&
    data[10] === 0x42 &&
    data[11] === 0x50
  ) {
    return 'image/webp'
  }

  return undefined
}

function readImportAttachment(
  inputPath: string,
  logger?: Logger
): ImportAttachment {
  const extname = path.extname(inputPath).replace(/^\./, '').toLowerCase()

  let data: Buffer
  try {
    const stats = fs.statSync(inputPath)

    if (stats.size > MAX_IMPORT_ATTACHMENT_BYTES) {
      throw new YAMLResumeError('IMPORT_INPUT_TOO_LARGE', {
        maxSize: String(MAX_IMPORT_ATTACHMENT_BYTES / (1024 * 1024)),
        path: inputPath,
      })
    }

    data = fs.readFileSync(inputPath)
  } catch (error) {
    if (error instanceof YAMLResumeError) {
      throw error
    }

    logger?.debug(
      joinNonEmptyString([
        'Error reading import input: ',
        toCodeBlock(getErrorMessage(error)),
      ])
    )
    throw new YAMLResumeError('FILE_READ_ERROR', { path: inputPath })
  }

  if (data.length > MAX_IMPORT_ATTACHMENT_BYTES) {
    throw new YAMLResumeError('IMPORT_INPUT_TOO_LARGE', {
      maxSize: String(MAX_IMPORT_ATTACHMENT_BYTES / (1024 * 1024)),
      path: inputPath,
    })
  }

  const mediaType = detectImageMediaType(data)
  if (!mediaType) {
    throw new YAMLResumeError('UNSUPPORTED_IMPORT_INPUT', {
      extname: extname || 'unknown',
      formats: SUPPORTED_IMPORT_FORMATS,
    })
  }

  return { data, mediaType }
}

/**
 * Extract source images into a normalized import input.
 *
 * Only images are supported for now. Multiple paths are converted to ordered
 * attachments for pages of the same resume. Text-based formats (txt, md, docx,
 * pdf) will map to `text` or `attachments` here without changing the pipeline.
 *
 * @param inputPaths - One or more source image paths in page order.
 * @param logger - Optional logger for progress messages.
 * @returns The normalized import input.
 * @throws {YAMLResumeError} When a file cannot be read, is too large, or has an
 *   unsupported format.
 */
export async function extractImportInput(
  inputPaths: string | string[],
  logger?: Logger
): Promise<ImportResumeInput> {
  const normalizedPaths = Array.isArray(inputPaths) ? inputPaths : [inputPaths]
  if (normalizedPaths.length === 0) {
    throw new YAMLResumeError('UNSUPPORTED_IMPORT_INPUT', {
      extname: 'none',
      formats: SUPPORTED_IMPORT_FORMATS,
    })
  }

  const attachments: ImportAttachment[] = []
  let totalBytes = 0

  for (const inputPath of normalizedPaths) {
    const attachment = readImportAttachment(inputPath, logger)
    totalBytes += attachment.data.length

    if (totalBytes > MAX_IMPORT_ATTACHMENT_BYTES) {
      throw new YAMLResumeError('IMPORT_INPUT_TOO_LARGE', {
        maxSize: String(MAX_IMPORT_ATTACHMENT_BYTES / (1024 * 1024)),
        path: inputPath,
      })
    }

    attachments.push(attachment)
  }

  return { attachments }
}

/**
 * Import a resume from another format with AI.
 *
 * @param inputPaths - One or more source image paths in page order.
 * @param outputPath - The output resume file path.
 * @param options - Optional model, base URL, retry, language and logger settings.
 * @throws {YAMLResumeError} When a file is missing, unsupported, too large, the
 *   output already exists, or writing fails.
 */
export async function importResumeFile(
  inputPaths: string | string[],
  outputPath: string,
  options: ImportResumeFileOptions = {}
): Promise<void> {
  if (fs.existsSync(outputPath)) {
    throw new YAMLResumeError('FILE_CONFLICT', { path: outputPath })
  }

  const {
    model,
    baseURL,
    maxRetries,
    onChunk,
    logger,
    language,
    withLayouts,
    withComments,
  } = options

  if (language !== undefined) {
    validateLocaleLanguage(language)
  }

  const normalizedPaths = Array.isArray(inputPaths) ? inputPaths : [inputPaths]
  for (const inputPath of normalizedPaths) {
    if (!fs.existsSync(inputPath)) {
      throw new YAMLResumeError('FILE_NOT_FOUND', { path: inputPath })
    }
  }

  const input = await extractImportInput(normalizedPaths, logger)

  logger?.start('Importing resume...')

  let content: string
  try {
    content = await importResume(input, {
      model: getModelFromEnv({
        ...(model && { model }),
        ...(baseURL && { baseURL }),
      }),
      ...(maxRetries !== undefined && { maxRetries }),
      ...(onChunk && { onChunk }),
      ...(language !== undefined && { language: language as LocaleLanguage }),
      ...(withLayouts !== undefined && { withLayouts }),
      ...(withComments !== undefined && { withComments }),
    })
  } catch (error) {
    logger?.debug(
      joinNonEmptyString([
        'Error importing resume: ',
        toCodeBlock(getErrorMessage(error)),
      ])
    )
    throw error
  }

  const validationIssues = validateResume(content, ResumeSchema)

  try {
    fs.writeFileSync(outputPath, content, { flag: 'wx' })
    logger?.success(`Imported ${outputPath} successfully.`)
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'EEXIST') {
      throw new YAMLResumeError('FILE_CONFLICT', { path: outputPath })
    }

    logger?.debug(
      joinNonEmptyString([
        'Error writing imported resume file: ',
        toCodeBlock(getErrorMessage(error)),
      ])
    )
    throw new YAMLResumeError('FILE_WRITE_ERROR', { path: outputPath })
  }

  if (validationIssues.length > 0) {
    logger?.warn(
      `Imported ${outputPath} with ${validationIssues.length} schema issue(s). Run \`yamlresume validate ${outputPath}\` to review them.`
    )
  }
}
