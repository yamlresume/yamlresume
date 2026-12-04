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

import { AIResumeError } from '@yamlresume/ai'
import { getErrorMessage, type Logger, YAMLResumeError } from '@yamlresume/core'
import { importResumeFile } from '@yamlresume/node'
import { Command } from 'commander'
import { consola } from 'consola'
import type { Ora } from 'ora'
import ora from 'ora'

import { AI_ENVIRONMENT_VARIABLES_HELP_TEXT } from './const'
import { parseRetryCount } from './utils'

/**
 * Help text describing image import limitations for the CLI.
 */
export const AI_IMPORT_HELP_TEXT = `
Import notes:

  Only image files are supported: .png, .jpg, .jpeg, .webp, .gif.
  Pass image paths in page order, followed by the output resume filename:
    yamlresume ai import page-01.png page-02.png resume.yml
  A vision-capable model is required. Use --model to select one when the
  provider default does not accept image input.
`

/**
 * Options passed to the import command action.
 */
export interface ImportCommandOptions {
  model?: string
  baseUrl?: string
  retry?: number
  language?: string
  layouts: boolean
  comments: boolean
}

/**
 * Handle the `ai import` command.
 *
 * @param this - The Commander command instance.
 * @param inputPaths - The source image paths in page order.
 * @param output - The output resume filename.
 * @param options - The command options.
 */
export async function handleImportCommand(
  this: Command,
  inputPaths: string[],
  output: string,
  options: ImportCommandOptions
): Promise<void> {
  let spinner: Ora | undefined
  let streamedText = ''

  const logger: Logger = {
    start: (message) => {
      spinner = ora(message).start()
    },
    success: (message) => {
      if (spinner) {
        spinner.succeed(message)
      } else {
        consola.success(message)
      }
    },
    debug: consola.debug,
    info: consola.info,
    log: consola.log,
    warn: consola.warn,
    error: () => {},
  }

  try {
    await importResumeFile(inputPaths, output, {
      model: options.model,
      baseURL: options.baseUrl,
      maxRetries: options.retry,
      language: options.language,
      withLayouts: options.layouts,
      withComments: options.comments,
      onChunk: (chunk) => {
        streamedText += chunk
        if (spinner) {
          spinner.text = `Importing resume...\n${streamedText.slice(-200)}`
        }
      },
      logger,
    })
  } catch (error) {
    spinner?.fail('Failed to import resume')

    const message = getErrorMessage(error)

    if (
      error instanceof AIResumeError &&
      error.code === 'UNSUPPORTED_LANGUAGE'
    ) {
      consola.warn(message)
      process.exitCode = 1
      return
    }

    if (consola.level >= 4 && error instanceof Error && error.stack) {
      consola.error(error.stack)
    }

    this.error(message, {
      exitCode: error instanceof YAMLResumeError ? error.errno : 1,
    })
  }
}

/**
 * Create a command instance to import a resume from an image with AI.
 */
export function createAIImportCommand() {
  return new Command()
    .name('import')
    .description('import a resume from one or more images with AI')
    .usage('[options] <image-1.png> [image-2.png ...] <output>')
    .option('-m, --model <model>', 'AI provider model to use')
    .option('-b, --base-url <url>', 'AI provider base URL')
    .option(
      '-r, --retry <count>',
      'maximum retries when validation fails (default: 2)',
      parseRetryCount
    )
    .option('-l, --language <language>', 'locale language override')
    .option('--no-layouts', 'do not append the default layouts block')
    .option('--no-comments', 'do not inject YAML comments')
    .argument(
      '<paths...>',
      'ordered image paths followed by the output resume filename'
    )
    .addHelpText(
      'after',
      AI_ENVIRONMENT_VARIABLES_HELP_TEXT + AI_IMPORT_HELP_TEXT
    )
    .action(
      (paths: string[], options: ImportCommandOptions, command: Command) => {
        if (paths.length < 2) {
          return command.error(
            'Provide at least one input image and an output filename.',
            { exitCode: 1 }
          )
        }

        return handleImportCommand.call(
          command,
          paths.slice(0, -1),
          paths[paths.length - 1],
          options
        )
      }
    )
}
