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

import { get } from 'lodash-es'

import type { Parser } from '@/compiler'
import { MarkdownParser } from '@/compiler'
import type { Resume, ResumeAssets } from '@/models'
import { CalmDocxRenderer } from './docx'
import { HtmlRenderer } from './html'
import {
  JakeLatexRenderer,
  ModerncvBankingLatexRenderer,
  ModerncvCasualLatexRenderer,
  ModerncvClassicLatexRenderer,
} from './latex'
import { MarkdownRenderer } from './markdown'
import { JakeTypstRenderer } from './typst'

const DOCX_RESUME_RENDERER_MAP = {
  calm: CalmDocxRenderer,
}

const LATEX_RESUME_RENDERER_MAP = {
  jake: JakeLatexRenderer,
  'moderncv-banking': ModerncvBankingLatexRenderer,
  'moderncv-classic': ModerncvClassicLatexRenderer,
  'moderncv-casual': ModerncvCasualLatexRenderer,
}

const TYPST_RESUME_RENDERER_MAP = {
  jake: JakeTypstRenderer,
}

/**
 * Options for creating a resume renderer.
 */
export interface RendererOptions {
  /** External assets, such as the profile image, loaded by the caller. */
  assets?: ResumeAssets
}

/**
 * Get the appropriate resume renderer based on the provided resume layout.
 *
 * @param {number} layoutIndex - The index of the layout to use.
 * @param {Parser} summaryParser - The parser instance for the summary field.
 * Default to `MarkdownParser` if not provided.
 * @param {RendererOptions} options - Optional renderer options, such as the
 * loaded profile image.
 * @returns {Renderer} The renderer instance for the specified template.
 */
export function getResumeRenderer(
  resume: Resume,
  layoutIndex: number,
  summaryParser: Parser = new MarkdownParser(),
  options: RendererOptions = {}
) {
  const renderer = createResumeRenderer(resume, layoutIndex, summaryParser)
  renderer.assets = options.assets ?? {}
  return renderer
}

function createResumeRenderer(
  resume: Resume,
  layoutIndex: number,
  summaryParser: Parser
) {
  const layout = resume.layouts?.[layoutIndex]

  if (!layout) {
    throw new Error(
      `Layout not found in resume.layouts at index: ${layoutIndex}.`
    )
  }

  if (!layout.engine) {
    throw new Error(`Layout engine not found at index: ${layoutIndex}.`)
  }

  switch (layout.engine) {
    case 'docx': {
      const template = layout.template

      // default to use calm style if template is not specified
      if (!template) {
        return new CalmDocxRenderer(resume, layoutIndex, summaryParser)
      }

      return new (get(DOCX_RESUME_RENDERER_MAP, template, CalmDocxRenderer))(
        resume,
        layoutIndex,
        summaryParser
      )
    }
    case 'html':
      return new HtmlRenderer(resume, layoutIndex, summaryParser)
    case 'markdown':
      return new MarkdownRenderer(resume, layoutIndex, summaryParser)
    case 'latex': {
      const template = layout.template

      // default to use moderncv banking style if template is not specified
      if (!template) {
        return new ModerncvBankingLatexRenderer(
          resume as Resume,
          layoutIndex,
          summaryParser
        )
      }

      return new (get(
        LATEX_RESUME_RENDERER_MAP,
        template,
        ModerncvBankingLatexRenderer
      ))(resume as Resume, layoutIndex, summaryParser)
    }
    case 'typst': {
      const template = layout.template

      // default to use jake style if template is not specified
      if (!template) {
        return new JakeTypstRenderer(resume, layoutIndex, summaryParser)
      }

      return new (get(TYPST_RESUME_RENDERER_MAP, template, JakeTypstRenderer))(
        resume,
        layoutIndex,
        summaryParser
      )
    }
    default:
      // @ts-expect-error
      throw new Error(`Unknown engine: ${layout.engine}`)
  }
}
