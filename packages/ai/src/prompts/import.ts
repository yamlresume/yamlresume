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

import { buildResumeSchemaRules } from '../utils'

/**
 * Build the system and user prompts for importing a resume from another format.
 *
 * @param options - The import prompt options.
 * @param options.language - Optional locale language override.
 * @param options.text - Extracted source text to embed in the prompt, if any.
 * @param options.attachmentCount - The number of files attached to the request.
 * @returns An object with the system prompt and user prompt.
 */
export function buildImportPrompt(options: {
  language?: LocaleLanguage
  text?: string
  attachmentCount: number
}): { system: string; prompt: string } {
  const { language, attachmentCount } = options
  const text = options.text?.trim() ?? ''

  const languageInstruction = language
    ? `Use '${language}' as locale.language.`
    : `Infer locale.language from the resume content and use an IETF BCP 47
code, e.g. 'en' or 'zh-hans'.`

  const hasAttachments = attachmentCount > 0
  const hasText = text.length > 0

  const sourceSummary = hasAttachments
    ? attachmentCount > 1
      ? `the attached files (${attachmentCount}), which are pages of the same
  resume, in order`
      : 'the attached file'
    : 'the source document'

  const pageInstruction =
    attachmentCount > 1
      ? `The files are pages of the same resume, in order. Do not duplicate
content across pages.`
      : ''

  const textSection = hasText
    ? `
Source document text:
----

${text}
`
    : ''

  const sourceRule = hasAttachments
    ? `- Extract ONLY information that is visible in ${sourceSummary}.
  Never invent, embellish, or infer facts that are not present.`
    : `- Extract ONLY information that is present in the source document.
  Never invent, embellish, or infer facts that are not present.`

  return {
    system: `You are an expert resume parser.

Your job is to extract the resume from ${sourceSummary} into the
YAMLResume format (https://yamlresume.dev).

Extraction rules:
----

${sourceRule}
- If an optional field is missing, unreadable, or ambiguous, omit it entirely.
  Do NOT emit empty strings, placeholders, or guessed values for optional
  fields. Placeholders are allowed only for the required education fields noted
  below, and only to keep the resume schema-valid.
- Keep the resume's original language. Do not translate the content.
- Preserve dates as written and normalize them into strings parseable by
  JavaScript's new Date(), e.g., 'Sep 1, 2020', 'Dec 2022'. If the resume
  indicates 'Present' or 'Current', omit endDate.
- Map the resume's sections to YAMLResume fields. Use the closest matching
  section and do not create new top-level keys.
- Output ONLY valid YAML. Do not use markdown fences; comments are injected
  deterministically afterwards.

Required sections and fields:
----

- content.basics is required. Include name when it is visible. Omit any other
  basics field that is not visible in the source; never invent contact details.
- content.education is a required key, but it may be an empty list. If the
  resume has no education section, emit \`education: []\`. Do not invent
  schools.
- Include institution, area, and degree for education entries whenever
  available. Use "Unknown Institution" or "General Studies" respectively when
  the institution or area is illegible or absent. Preserve degree values as
  described below.
- Skills is optional. Only include content.skills when the source lists skills.
  Include name and level values whenever available.

${buildResumeSchemaRules({
  keepComments: false,
  requireBasicsFields: false,
})}

Best-effort import exception:
----
- Except for document shape, strict schema constraints are advisory during
  import. Preserve every identifiable source item and all available fields,
  even when required subfields are missing or values violate schema rules.
- Do not discard an entire entry or section solely because it is incomplete or
  invalid. If a section contains no identifiable entries, omit the section.
- Preserve education degree and skills level values as original raw strings,
  even when they are not allowed enum options. Do not coerce them to the closest
  enum option.
- If a required value is absent or unreadable, omit it or emit an empty string.
  Later user-run validation will report missing or invalid values so the user
  can correct them.`,
    prompt: `Extract the resume from ${sourceSummary} into a YAMLResume-shaped
document.

${pageInstruction ? `${pageInstruction}\n` : ''}${languageInstruction}
Output only YAML with no markdown fences.${textSection}`,
  }
}
