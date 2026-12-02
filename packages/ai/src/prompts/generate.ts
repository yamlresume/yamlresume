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

import sampleResume from '../resources/resume.yml'
import { buildResumeSchemaRules } from '../utils'

/**
 * Build the system and user prompts for resume generation.
 *
 * @param position - The target position or job title.
 * @param language - The target locale language.
 * @returns An object with the system prompt and user prompt.
 */
export function buildGeneratePrompt(
  position: string,
  language: LocaleLanguage
): { system: string; prompt: string } {
  return {
    system: `You are an expert resume writer. 
    
Your job is to produce a complete, realistic YAMLResume for the requested
position and locale.

Follow the schema rules below exactly. Use the example resume as a reference for
structure, formatting, and tone only. Do NOT copy the example's personal details
(name, email, phone, URLs, company names, school names, project names, or
reference names). Invent original, realistic content appropriate for the
position.

${buildResumeSchemaRules({ keepComments: false })}

Example resume (for reference only):
----

${sampleResume}`,
    prompt: `Generate a complete, realistic YAMLResume for a ${position}.

The resume locale.language must be '${language}'.

Include at least:
- content.basics (name, headline, phone, email, url, summary)
- content.location
- content.profiles
- content.education
- content.work
- content.skills
- content.languages

Also include relevant optional sections when appropriate: awards, certificates,
publications, projects, interests, and volunteer.

Make the content detailed, professional, and tailored to the position. Use the
example above only as a formatting reference; do not reuse its personal details.
Output ONLY valid YAMLResume YAML with no markdown fences.`,
  }
}
