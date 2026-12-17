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

import { getErrorMessage } from '@yamlresume/core'
import chokidar from 'chokidar'
import { coalesce } from 'coalescifn'

import {
  type BuildResumeFileOptions,
  buildResumeFile,
  logBuildFailures,
} from './build'

/**
 * Watch a resume source file and rebuild on changes.
 *
 * - Only one build runs at a time.
 * - If multiple events arrive during a build, run exactly one more build after
 *   it finishes (coalesce bursts).
 * - Uses chokidar for robust file watching that handles editor operations.
 * - Build errors are logged and watching continues, so a missing TeX engine or
 *   a syntax error mid-edit never stops the watcher.
 *
 * @param resumePath - The resume file to watch
 * @param options - Build and watch options
 * @returns Chokidar watcher instance
 */
export function watchResumeFile(
  resumePath: string,
  options: BuildResumeFileOptions = { pdf: true, validate: true }
) {
  const { pdf, validate, output, timeout, engines, logger } = options

  // Never let a failure escape: `coalesce` swallows promise rejections, which
  // would otherwise hide build errors entirely, and a watch loop should stay
  // alive across bad states anyway.
  const build = async () => {
    try {
      const { outputs, failures, imagePath } = await buildResumeFile(
        resumePath,
        {
          pdf,
          validate,
          output,
          timeout,
          engines,
          logger,
        }
      )

      logBuildFailures(failures, outputs, logger)

      // rebuild when the local profile image changes, too
      if (imagePath) {
        watcher.add(imagePath)
      }
    } catch (error) {
      logger?.error(getErrorMessage(error))
    }
  }

  // there should be only one build running at a time
  const exclusiveBuild = coalesce(build)

  // use chokidar for robust file watching that handles vim and other editors
  // properly.
  //
  // vim will save the file in a single atomic operation, that being said, it
  // will first create a temporary file (the '.swp' file), then rename it to the
  // final file.
  //
  // Node.js `fs.watch` has trouble with this, so we use chokidar instead.
  const watcher = chokidar.watch(resumePath, {
    awaitWriteFinish: {
      stabilityThreshold: 200, // wait 200ms after file stops changing
      pollInterval: 200, // check every 200ms
    },
    ignoreInitial: true, // don't trigger on initial file discovery
  })

  // handle file changes - chokidar's awaitWriteFinish already handles
  // debouncing
  watcher.on('change', () => exclusiveBuild())

  // handle file additions (in case file gets recreated)
  watcher.on('add', () => exclusiveBuild())

  // initial build
  exclusiveBuild()

  logger?.start(`Watching file changes: ${resumePath}...`)

  return watcher
}
