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
import {
  getErrorMessage,
  joinNonEmptyString,
  YAMLResumeError,
} from '@yamlresume/core'
import {
  BUILD_ENGINES,
  type BuildEngine,
  type BuildFailure,
  buildResumeFile,
  isBuildEngine,
  LATEX_COMPILE_TIMEOUT,
  logBuildFailures,
  readResumeFile,
} from '@yamlresume/node'
import { Command, InvalidArgumentError, Option } from 'commander'
import { consola } from 'consola'
import { cliLogger } from '../utils/consola'
import {
  prettifySchemaValidationError,
  prettifyYamlParseError,
} from '../utils/format'

/**
 * Parse and validate the timeout option.
 *
 * If the value is invalid, logs a warning and returns the default timeout.
 *
 * @param value - The timeout value in seconds as a string.
 * @returns The parsed timeout in seconds.
 */
export function parseTimeout(value: string): number {
  const num = Number(value)

  if (Number.isNaN(num) || num < 0) {
    consola.warn(
      joinNonEmptyString(
        [
          `Invalid timeout value: "${value}".`,
          `Using default timeout: ${LATEX_COMPILE_TIMEOUT}s.`,
          'Timeout must be a non-negative number in seconds (0 to disable).',
        ],
        ' '
      )
    )
    return LATEX_COMPILE_TIMEOUT
  }

  return num
}

/**
 * Report layouts that failed to build, then exit non-zero if any did.
 *
 * Builds are best-effort, so failures are surfaced only after every other
 * layout has been attempted. The exit code mirrors the first failure's errno so
 * scripts can still distinguish a missing TeX engine from a broken one.
 *
 * @param failures - The layouts that failed, in build order.
 * @param outputs - The files that were written successfully.
 */
export function reportBuildFailures(
  failures: BuildFailure[],
  outputs: string[]
): void {
  if (failures.length === 0) {
    return
  }

  logBuildFailures(failures, outputs, cliLogger)

  const [first] = failures
  if (first?.error instanceof YAMLResumeError) {
    process.exit(first.error.errno)
  }

  process.exit(1)
}

/**
 * Collect engine names from repeated or comma-separated `--engine` values.
 *
 * Accepts `-e latex -e typst` and `-e latex,typst`. Commander calls this
 * reducer once per flag occurrence with the accumulated list. Invalid engines
 * and values that name no engine at all are rejected, so a typo — or an empty
 * variable like `-e "$ENGINES"` — never silently builds everything.
 *
 * @param value - The raw flag value, optionally comma-separated.
 * @param previous - Engines collected so far.
 * @returns The accumulated engine list.
 */
export function collectEngines(
  value: string,
  previous: BuildEngine[] = []
): BuildEngine[] {
  const engines: BuildEngine[] = []

  for (const raw of value.split(',')) {
    const engine = raw.trim()
    if (engine.length === 0) continue

    if (!isBuildEngine(engine)) {
      throw new InvalidArgumentError(
        joinNonEmptyString(
          [
            `Invalid engine: "${engine}".`,
            `Supported engines are: ${BUILD_ENGINES.join(', ')}.`,
          ],
          ' '
        )
      )
    }

    engines.push(engine)
  }

  if (engines.length === 0) {
    throw new InvalidArgumentError(
      joinNonEmptyString(
        [
          `No engine specified in "${value}".`,
          `Supported engines are: ${BUILD_ENGINES.join(', ')}.`,
        ],
        ' '
      )
    )
  }

  return [...previous, ...engines]
}

/**
 * Build the `--engine` option shared by the `build` and `dev` commands.
 *
 * @returns The configured commander option.
 */
export function createEngineOption() {
  return new Option(
    '-e, --engine <engine>',
    `only build the given engine(s): ${BUILD_ENGINES.join(', ')}`
  ).argParser(collectEngines)
}

/**
 * Options passed to the build command action.
 */
export interface BuildCommandOptions {
  pdf: boolean
  validate: boolean
  output?: string
  timeout: number
  engine?: BuildEngine[]
}

/**
 * Handle the `build` command.
 *
 * @param resumePath - The resume file path.
 * @param options - The command options.
 */
export async function handleBuildCommand(
  resumePath: string,
  options: BuildCommandOptions
): Promise<void> {
  try {
    const { validated, errors } = readResumeFile(resumePath, {
      validate: options.validate,
    })

    if (validated === 'failed' && errors) {
      const resumeStr = fs.readFileSync(resumePath, 'utf8')
      for (const error of errors) {
        consola.log(prettifySchemaValidationError(error, resumePath, resumeStr))
      }
    }

    const { engine, ...buildOptions } = options

    const { outputs, failures } = await buildResumeFile(resumePath, {
      ...buildOptions,
      validate: false,
      engines: engine ?? [],
      logger: consola,
    })

    reportBuildFailures(failures, outputs)
  } catch (error) {
    if (error instanceof YAMLResumeError) {
      if (error.code === 'INVALID_YAML') {
        const resumeStr = fs.readFileSync(resumePath, 'utf8')
        consola.log(
          prettifyYamlParseError(error.message, resumePath, resumeStr)
        )
      }
      consola.error(getErrorMessage(error))
      process.exit(error.errno)
      return
    }

    consola.error(getErrorMessage(error))
    process.exit(1)
    return
  }
}

/**
 * Create a command instance to build a YAML resume to its configured layouts
 */
export function createBuildCommand() {
  return new Command()
    .name('build')
    .description(
      'build a resume to Docx, HTML, Markdown, LaTeX/PDF or Typst/PDF'
    )
    .argument('<resume-path>', 'the resume file path')
    .option('--no-pdf', 'only generate source files (TeX/Typst) without PDF')
    .option('--no-validate', 'skip resume schema validation')
    .addOption(createEngineOption())
    .option('-o, --output <dir>', 'output directory for generated files')
    .option(
      '-t, --timeout <seconds>',
      joinNonEmptyString(
        [
          'timeout for LaTeX/Typst compilation in seconds',
          `(default: ${LATEX_COMPILE_TIMEOUT}, 0 to disable)`,
        ],
        ' '
      ),
      (value) => parseTimeout(value)
    )
    .action(handleBuildCommand)
}
