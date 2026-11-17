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

import type { Logger } from '@yamlresume/core'
import { consola } from 'consola'

/**
 * Logger that routes errors and warnings through consola's log-object API with
 * `badge: false`.
 *
 * consola's badge formatting surrounds every error and warning with blank
 * lines, so consecutive failures end up separated by two empty lines. Disabling
 * the badge for these two levels keeps them single-spaced.
 */
export const cliLogger: Logger = {
  start: (message) => consola.start(message),
  success: (message) => consola.success(message),
  debug: (message) => consola.debug(message),
  info: (message) => consola.info(message),
  log: (message) => consola.log(message),
  warn: (message) => consola.warn({ badge: false, message }),
  error: (message) => consola.error({ badge: false, message }),
}

/**
 * Set the verbose mode for consola
 *
 * @param verbose - Whether to enable verbose mode
 * @see https://github.com/unjs/consola?tab=readme-ov-file#log-level
 */
export function setVerboseLog(verbose: boolean) {
  consola.level = verbose ? 4 : 3
}
