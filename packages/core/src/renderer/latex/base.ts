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

import { capitalize } from 'lodash-es'

import type { LatexLayout } from '@/models'
import { escapeLatexUrl, joinNonEmptyString, showIf } from '@/utils'
import { Renderer } from '../base'
import { DEFAULT_LINE_SPACING, LINE_SPACING_MAP } from './constants'
import { normalizeUnit } from './preamble'

/**
 * Base class for LaTeX renderers.
 */
export abstract class LatexRenderer extends Renderer {
  /**
   * Check if the resume is a CJK resume.
   */
  protected isCJKResume(): boolean {
    return ['zh-hans', 'zh-hant-hk', 'zh-hant-tw', 'ja'].includes(
      this.resume.locale?.language
    )
  }

  /**
   * Render the LaTeX packages for Spanish support and other languages
   */
  protected renderBabelConfig(): string {
    switch (this.resume.locale?.language) {
      case 'es':
        return `%% Babel config for Spanish language
% \\usepackage[spanish]{babel} has some conflicting issues with moderncv
% so we have to use enable the following options to make it work
%
% ref:
% - https://tex.stackexchange.com/a/140161/36007
\\usepackage[spanish,es-lcroman]{babel}`
      case 'fr':
        return `%% Babel config for French language
% ref:
% - https://latex3.github.io/babel/guides/locale-french.html
\\usepackage[french]{babel}`
      case 'it':
        return `%% Babel config for Italian language
% ref:
% - https://latex3.github.io/babel/guides/locale-italian.html
\\usepackage[italian]{babel}`
      case 'no':
        return `%% Babel config for Norwegian language
% ref:
% - https://latex3.github.io/babel/guides/locale-norwegian.html
\\usepackage[norsk]{babel}`
      case 'nl':
        return `%% Babel config for Dutch language
% ref:
% - https://latex3.github.io/babel/guides/locale-dutch.html
\\usepackage[dutch]{babel}`
      case 'de':
        return `%% Babel config for German language
% ref:
% - https://latex3.github.io/babel/guides/locale-german.html
\\usepackage[ngerman]{babel}`
      case 'id':
        return `%% Babel config for Indonesian (Bahasa Indonesia) language
% ref:
% - https://latex3.github.io/babel/guides/locale-indonesian.html
\\usepackage[indonesian]{babel}`
      case 'pt-br':
        return `%% Babel config for Brazilian Portuguese language
% ref:
% - https://latex3.github.io/babel/guides/locale-portuguese.html
\\usepackage[brazilian]{babel}`
      default:
        return `%% Babel config for English language
\\usepackage[english]{babel}`
    }
  }

  /**
   * Render the fontspec configuration.
   */
  protected renderFontspecConfig(): string {
    const layout = this.resume.layouts?.[this.layoutIndex] as LatexLayout

    const numbers = layout?.advanced?.fontspec?.numbers

    const linuxLibertineFont = 'Linux Libertine'
    const linuxLibertineOFont = 'Linux Libertine O'

    const fontFamily = layout?.typography?.fontFamily
    const fonts = fontFamily
      ?.split(',')
      .map((font) => font.trim())
      .filter((font) => font.length > 0)
    // reverse the fonts so that the first font in the list will be the last one
    // to be set, so it will be the one used if it exists
    const fontList = Array.from(
      new Set([...(fonts ?? []), linuxLibertineOFont, linuxLibertineFont])
    ).reverse()

    return `%% fontspec
\\usepackage{fontspec}

${fontList
  .map(
    (font) => `\\IfFontExistsTF{${font}}{
  \\setmainfont[${joinNonEmptyString(
    [
      'Ligatures={TeX, Common}',
      `Numbers=${numbers}`,
      showIf(this.isCJKResume(), `ItalicFont=${font}`),
    ],
    ', '
  )}]{${font}}
}{}`
  )
  .join('\n')}`
  }

  /**
   * Get the preferred Noto CJK font regions for the resume language, in
   * order of preference. CJK characters get the wrong glyph variants when
   * rendered with the wrong regional font (e.g. Japanese kanji with an SC
   * font), so pick the region matching the locale, falling back to the
   * next region via \\IfFontExistsTF when the font is not installed.
   */
  protected getCJKFontRegions(): string[] {
    switch (this.resume.locale?.language) {
      case 'ja':
        return ['JP']
      case 'zh-hant-hk':
        // HK faces are only shipped by newer Noto CJK releases
        return ['HK', 'TC']
      case 'zh-hant-tw':
        return ['TC']
      default:
        return ['SC']
    }
  }

  /**
   * Render the LaTeX packages for CJK support
   */
  protected renderCTeXConfig(): string {
    const regions = this.getCJKFontRegions()

    const renderCJKFont = (
      style: string,
      command: string,
      candidates: string[]
    ): string => {
      if (candidates.length === 0) {
        return ''
      }

      const [region, ...rest] = candidates
      const font = `Noto ${style} CJK ${region}`
      const fallback = renderCJKFont(style, command, rest)

      return `\\IfFontExistsTF{${font}}{
  \\setCJK${command}font{${font}}
}{${fallback ? `\n${fallback}` : ''}}`
    }

    return `%% CTeX
% CJK support, used to show CJK characters in the resume
%
% - heading=false: disable ctex heading
% - punct=kaiming: use kaiming punctuations styles for CJK
% - scheme=plain: use plain scheme, do not override \\normalsize font size
% - space=auto: space settings for CJK characters
%
% CJK fonts are resolved per locale language, e.g. Noto Serif/Sans CJK JP
% for Japanese resumes, with fallback to the next region if not installed
%
% ref:
% - http://ctan.mirrorcatalogs.com/language/chinese/ctex/ctex.pdf
\\usepackage[UTF8, heading=false, punct=kaiming, scheme=plain, space=auto]{ctex}

${renderCJKFont('Serif', 'main', regions)}
${renderCJKFont('Sans', 'sans', regions)}`
  }

  /**
   * Render the page layout/margins using the geometry package.
   *
   * @returns The LaTeX code for page layout/margins configuration
   */
  protected renderGeometry(): string {
    const layout = this.resume.layouts?.[this.layoutIndex]

    const page = (layout as LatexLayout)?.page

    const margins = page?.margins

    const t = normalizeUnit(margins?.top)
    const b = normalizeUnit(margins?.bottom)
    const l = normalizeUnit(margins?.left)
    const r = normalizeUnit(margins?.right)

    return `%% page layout/margins
\\usepackage[top=${t}, bottom=${b}, left=${l}, right=${r}]{geometry}`
  }

  /**
   * Render the line spacing configuration using the setspace package.
   *
   * @returns The LaTeX code for line spacing configuration
   */
  protected renderLineSpacingConfig(): string {
    const layout = this.resume.layouts?.[this.layoutIndex] as LatexLayout
    const lineSpacing = layout?.typography?.lineSpacing || DEFAULT_LINE_SPACING
    const stretchValue = LINE_SPACING_MAP[lineSpacing]

    return `%% line spacing
\\usepackage{setspace}
\\setstretch{${stretchValue}}`
  }

  /**
   * Render URL configuration to use normal text instead of monospace.
   *
   * @returns The LaTeX code for URL configuration
   */
  protected renderUrlConfig(): string {
    return `%% URL styling - use normal text instead of monospace
\\urlstyle{same}`
  }

  /**
   * Whether links should be underlined in the document.
   */
  protected get showUnderlinedLinks(): boolean {
    const layout = this.resume.layouts?.[this.layoutIndex] as LatexLayout
    return layout?.typography?.links?.underline ?? false
  }

  /**
   * Render auto-underline configuration for all hyperref links.
   *
   * Redefines \\href to automatically underline link text when the layout
   * enables it. LaTeX's \\underline follows the box depth, so a link
   * containing descenders would sit lower than one without them, and it
   * draws the rule over the glyphs.
   *
   * Draw a fixed-baseline rule first and the text on top instead. The text
   * is measured into a savebox so the rule can match its width, while
   * \\smash keeps the rule from affecting line spacing. The rule's center
   * sits 1.3pt below the baseline, matching the Typst underline.
   *
   * The text is drawn with a white contour so descenders clear a gap in the
   * rule instead of crossing it, matching Typst's underline behavior.
   *
   * @returns The LaTeX code for auto-underlining links, or empty string
   */
  protected renderHrefUnderlineConfig(): string {
    if (!this.showUnderlinedLinks) {
      return ''
    }

    return `% Auto-underline all links
\\usepackage{contour}
\\contourlength{0.2pt}
\\newsavebox{\\yamlresumeUnderlineBox}
\\DeclareRobustCommand{\\yamlresumeFixedUnderline}[1]{%
  \\sbox{\\yamlresumeUnderlineBox}{#1}%
  \\rlap{\\smash{\\rule[-1.55pt]{\\wd\\yamlresumeUnderlineBox}{0.5pt}}}%
  \\contour{white}{#1}%
}%
% Defer until \\begin{document} so hyperref is already loaded
\\AtBeginDocument{%
  \\let\\oldhref\\href
  \\renewcommand{\\href}[2]{\\oldhref{#1}{\\yamlresumeFixedUnderline{#2}}}%
  \\let\\oldurl\\url
  \\renewcommand{\\url}[1]{\\yamlresumeFixedUnderline{\\oldurl{#1}}}%
}`
  }

  /**
   * Get FontAwesome icon for a network.
   */
  protected getFaIcon(network: string): string {
    if (!this.showIcons) {
      return ''
    }

    switch (network) {
      case 'Stack Overflow':
        return '{\\small \\faStackOverflow}\\ '
      case 'WeChat':
        return '{\\small \\faWeixin}\\ '
      default:
        return `{\\small \\fa${capitalize(network)}}\\ `
    }
  }

  /**
   * Whether to show icons in the rendered LaTeX.
   */
  protected get showIcons(): boolean {
    const layout = this.resume.layouts?.[this.layoutIndex] as LatexLayout
    return layout?.advanced?.showIcons ?? true
  }

  /**
   * Whether to show raw URLs or hide them behind reasonable text.
   */
  protected get showUrls(): boolean {
    const layout = this.resume.layouts?.[this.layoutIndex] as LatexLayout
    return layout?.advanced?.showUrls ?? true
  }

  /**
   * Render a URL in the URL position based on showUrls setting.
   *
   * When showUrls is true, returns the URL formatted with \url{}.
   * When showUrls is false, returns an empty string (the URL is hidden
   * and should be rendered as a clickable link on the adjacent text via
   * renderLinkedText instead).
   *
   * @param url - The URL to render
   * @returns The formatted URL LaTeX code, or empty string
   */
  protected renderUrl(url: string): string {
    if (!url) {
      return ''
    }
    if (this.showUrls) {
      return `\\url{${escapeLatexUrl(url)}}`
    }
    return ''
  }

  /**
   * Render text that may be linked to a URL.
   *
   * When showUrls is false and a URL is provided, the text is wrapped in a
   * clickable \href link. Otherwise, the plain text is returned.
   *
   * @param text - The text to display
   * @param url - Optional URL to link the text to
   * @returns The text, optionally wrapped in a hyperlink
   */
  protected renderLinkedText(text: string, url?: string): string {
    if (!url || this.showUrls) {
      return text
    }
    return `\\href{${escapeLatexUrl(url)}}{${text}}`
  }

  /**
   * Render a string with an icon.
   *
   * It should respect the `showIcons` option as well.
   *
   * @param icon The icon to use
   * @param info The string to use
   * @returns The string with an icon
   */
  protected iconedString(icon: string, info: string): string {
    if (!this.showIcons) {
      return info
    }

    return `{\\small ${icon}}~${info}`
  }
}
