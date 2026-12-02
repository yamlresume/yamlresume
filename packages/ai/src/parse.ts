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
  getErrorMessage,
  LOCALE_LANGUAGE_OPTIONS,
  type LocaleLanguage,
  type Resume,
  ResumeSchema,
} from '@yamlresume/core'
import yaml, { type Document, isMap, isSeq } from 'yaml'

import { AIResumeError } from './errors'

/**
 * Extract a YAML block from LLM output.
 *
 * Models often wrap YAML in markdown fences; this strips them.
 *
 * @param text - The raw text returned by the model.
 * @returns The YAML string.
 */
export function extractYamlFromLLM(text: string): string {
  const trimmed = text.trim()

  const fenceMatch = trimmed.match(/^```(?:yaml|yml)?\s*\n([\s\S]*?)\n```\s*$/)
  if (fenceMatch) {
    return fenceMatch[1].trim()
  }

  return trimmed
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

type ResumeValidationIssue = Extract<
  ReturnType<typeof ResumeSchema.safeParse>,
  { success: false }
>['error']['issues'][number]

const IMPORT_VALUE_ISSUE_CODES = new Set<string>([
  'custom',
  'invalid_format',
  'invalid_value',
  'too_big',
  'too_small',
])

function getIssueValue(
  resume: unknown,
  path: ResumeValidationIssue['path']
): unknown {
  let value = resume

  for (const key of path) {
    value = (Object(value) as Record<PropertyKey, unknown>)[key]
  }

  return value
}

function isImportValueIssue(
  issue: ResumeValidationIssue,
  resume: unknown
): boolean {
  if (issue.code === 'invalid_type') {
    return getIssueValue(resume, issue.path) === undefined
  }

  return IMPORT_VALUE_ISSUE_CODES.has(issue.code)
}

function validateImportShape(resume: unknown): void {
  if (
    !isRecord(resume) ||
    !isRecord(resume.content) ||
    !isRecord(resume.content.basics) ||
    !Array.isArray(resume.content.education)
  ) {
    throw new AIResumeError(
      'VALIDATION_FAILED',
      'Imported resume has invalid document shape: expected content.basics to be a mapping and content.education to be a list.'
    )
  }
}

function validateImportLocale(resume: unknown): void {
  if (!isRecord(resume) || !isRecord(resume.locale)) {
    return
  }

  const language = resume.locale.language
  if (
    typeof language === 'string' &&
    language.length > 0 &&
    !LOCALE_LANGUAGE_OPTIONS.includes(
      language as (typeof LOCALE_LANGUAGE_OPTIONS)[number]
    )
  ) {
    throw new AIResumeError(
      'UNSUPPORTED_LANGUAGE',
      `Unsupported resume language: '${language}'. YAMLResume does not support this language yet. Supported languages are: ${LOCALE_LANGUAGE_OPTIONS.join(', ')}.`
    )
  }
}

function applyImportLocaleOverride(
  resume: unknown,
  language?: LocaleLanguage
): unknown {
  if (!language || !isRecord(resume)) {
    return resume
  }

  const locale = resume.locale
  if (locale !== undefined && locale !== null && !isRecord(locale)) {
    return resume
  }

  return {
    ...resume,
    locale: { ...(isRecord(locale) ? locale : {}), language },
  }
}

function hasProjectRichText(description: string): boolean {
  return (
    description.includes('\n') ||
    /(\*\*[^*]+\*\*|__[^_]+__|\*[^*\n]+\*|_[^_\n]+_|\[[^\]]+\]\([^)]+\)|^\s*(?:[-*+]|\d+\.)\s+)/m.test(
      description
    )
  )
}

function normalizeImportedResumeDocument(doc: Document): void {
  const content = doc.get('content', true)
  if (!isMap(content)) {
    return
  }

  const basics = content.get('basics', true)
  if (isMap(basics) && basics.has('profiles')) {
    const nestedProfiles = basics.get('profiles', true)
    const profiles = content.get('profiles', true)

    if (profiles === undefined) {
      content.set('profiles', nestedProfiles)
      basics.delete('profiles')
    } else if (isSeq(profiles) && isSeq(nestedProfiles)) {
      profiles.items.push(...nestedProfiles.items)
      basics.delete('profiles')
    }
  }

  const projects = content.get('projects', true)
  if (!isSeq(projects)) {
    return
  }

  for (const project of projects.items) {
    if (!isMap(project)) {
      continue
    }

    const description = project.get('description')
    if (typeof description !== 'string' || !hasProjectRichText(description)) {
      continue
    }

    const summary = project.get('summary')
    if (
      summary !== undefined &&
      summary !== null &&
      typeof summary !== 'string'
    ) {
      continue
    }

    const hasSummary = typeof summary === 'string' && summary.trim().length > 0
    project.set(
      'summary',
      hasSummary ? `${summary.trimEnd()}\n\n${description}` : description
    )
    project.delete('description')
  }
}

function prepareImportedResumeForValidation(
  doc: Document,
  language?: LocaleLanguage
): unknown {
  normalizeImportedResumeDocument(doc)
  const localizedResume = applyImportLocaleOverride(doc.toJS(), language)
  validateImportShape(localizedResume)
  validateImportLocale(localizedResume)
  return localizedResume
}

function parseResume(
  text: string,
  prepareForValidation?: (doc: Document, resume: unknown) => unknown,
  acceptIssue?: (issue: ResumeValidationIssue, resume: unknown) => boolean
): { resume: Resume; doc: Document } {
  const yamlText = extractYamlFromLLM(text)

  let doc: Document
  try {
    doc = yaml.parseDocument(yamlText)
  } catch (error) {
    throw new AIResumeError(
      'VALIDATION_FAILED',
      `Failed to parse generated YAML: ${getErrorMessage(error)}`,
      error instanceof Error ? error : undefined
    )
  }

  if (doc.errors.length > 0) {
    throw new AIResumeError(
      'VALIDATION_FAILED',
      `Failed to parse generated YAML: ${doc.errors
        .map((error) => getErrorMessage(error))
        .join('; ')}`
    )
  }

  let resume: unknown
  try {
    resume = doc.toJS()
  } catch (error) {
    throw new AIResumeError(
      'VALIDATION_FAILED',
      `Failed to convert parsed YAML to JavaScript: ${getErrorMessage(error)}`,
      error instanceof Error ? error : undefined
    )
  }

  const validationResume = prepareForValidation
    ? prepareForValidation(doc, resume)
    : resume
  const result = ResumeSchema.safeParse(validationResume)

  if (!result.success) {
    const issues = result.error.issues.filter(
      (issue) => !acceptIssue?.(issue, validationResume)
    )

    if (issues.length === 0) {
      return { resume: validationResume as Resume, doc }
    }

    const message = issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ')
    throw new AIResumeError(
      'VALIDATION_FAILED',
      `Generated resume failed schema validation: ${message}`
    )
  }

  return { resume: result.data, doc }
}

/**
 * Extract, parse and validate LLM-generated YAML.
 *
 * Parsing is done with `yaml.parseDocument` so the returned AST can be reused
 * for downstream layout/comment injection without re-parsing the YAML string.
 *
 * @param text - The raw text returned by the model.
 * @returns The parsed resume and the parsed YAML document.
 * @throws {AIResumeError} When parsing or validation fails.
 */
export function parseGeneratedResume(text: string): {
  resume: Resume
  doc: Document
} {
  return parseResume(text)
}

/**
 * Parse an imported resume using best-effort document-shape validation while
 * preserving missing fields and value-level schema issues for later validation.
 *
 * @param text - The raw text returned by the model.
 * @param language - Optional locale override applied before validation.
 * @returns The parsed YAML document.
 * @throws {AIResumeError} When parsing, shape validation, or locale detection fails.
 */
export function parseImportedResume(
  text: string,
  language?: LocaleLanguage
): { doc: Document } {
  const { doc } = parseResume(
    text,
    (doc) => prepareImportedResumeForValidation(doc, language),
    isImportValueIssue
  )

  if (language) {
    if (isMap(doc.get('locale', true))) {
      doc.setIn(['locale', 'language'], language)
    } else {
      doc.set('locale', { language })
    }
  }

  return { doc }
}
