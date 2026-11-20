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

import escapeLatex from 'escape-latex'
import { isEmptyValue } from './object'

/**
 * Escape HTML entities in text.
 *
 * @param text - The text to escape.
 * @returns The escaped text.
 */
export function escapeHtml(text: string): string {
  const map: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }

  return text.replace(/[&<>"']/g, (m) => map[m])
}

/**
 * A wrapper around the escape-latex that handles null and undefined values.
 *
 * @param value - value to be escaped
 * @returns escaped value
 */
export function escapeLatexText(value: string | null | undefined) {
  if (isEmptyValue(value)) {
    return value
  }

  return escapeLatex(value)
}

/**
 * Escape a value for use as a URL argument of LaTeX macros such as `\url` or
 * `\href`.
 *
 * URLs cannot use the text-mode `escapeLatex`: `~` must stay raw because
 * `\url` is verbatim-like (escaping it yields a literal `\textasciitilde{}`
 * in the link target), while `%` and `#` must be escaped because they are
 * tokenized before the macro sees them (a raw `%` starts a comment and a raw
 * `#` is a parameter token). `&` and `_` are escaped as well so that URLs
 * nested in macro arguments (e.g. `\url` inside moderncv's `\cvline` or a
 * `tabular`) cannot be mistaken for alignment tabs or subscripts. hyperref
 * turns every escaped character back into the literal character when it
 * builds the link target.
 *
 * @param value - value to be escaped
 * @returns escaped value
 */
export function escapeLatexUrl(value: string | null | undefined) {
  if (isEmptyValue(value)) {
    return value
  }

  return value.replace(/[%#&_]/g, (char) => `\\${char}`)
}

/**
 * Escape a resume value for LaTeX.
 *
 * URLs reach `\url` and `\href` almost verbatim, so they need URL-specific
 * escaping, while every other field is escaped as prose text.
 *
 * @param input - The value to escape.
 * @param field - The resume field the value belongs to.
 * @returns The escaped value.
 */
export function escapeLatexValue(input: string, field?: string) {
  return field === 'url' ? escapeLatexUrl(input) : escapeLatexText(input)
}

/**
 * Check if a string is empty or only contains whitespace
 *
 * @param value - string to check
 * @returns True if string is empty or only contains whitespace, false otherwise
 */
export function isEmptyString(value: string) {
  return typeof value === 'string' && value.trim().length === 0
}

/**
 * Show content if predicate is true
 *
 * @param predicate - The predicate to check
 * @param content - The content to show
 * @returns The content if predicate is true, empty string otherwise
 */
export function showIf(predicate: boolean, content: string) {
  return predicate ? content : ''
}

/**
 * Show content if value is not empty
 *
 * @param value - The value to check (undefined, null, object, or string)
 * @param content - The content to show
 * @returns The content if value is not empty, empty string otherwise
 */
export function showIfNotEmpty(
  value: undefined | null | object | string,
  content: string
) {
  return showIf(!isEmptyValue(value), content)
}

/**
 * Join an array of strings , but only if the string is not empty
 *
 * @param codes - The array of strings to join
 * @param separator - The separator to join the strings with
 * @returns The joined string
 */
export function joinNonEmptyString(
  codes: string[],
  separator = '\n\n'
): string {
  return codes.filter((code) => !isEmptyString(code)).join(separator)
}

/**
 * Convert an unknown error value into a human-readable string.
 *
 * @param error - The error value.
 * @returns The error message if it is an Error, otherwise its string representation.
 */
export function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/**
 * Convert a string to a code block in markdown format
 *
 * @param code - The string to convert
 * @param lang - The language of the code block
 * @returns The code block
 */
export function toCodeBlock(code?: string, lang?: string): string {
  if (isEmptyValue(code)) {
    return ''
  }

  return `\`\`\`${lang || ''}\n${code}\n\`\`\``
}
