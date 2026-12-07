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
import path from 'node:path'

import { ResumeSchema } from '@yamlresume/core'
import chalk from 'chalk'
import { Command } from 'commander'
import { consola } from 'consola'
import yaml from 'yaml'
import packageJson from '../package.json' with { type: 'json' }
import {
  type ConversionIssue,
  convertRenderCVDocument,
  UnsupportedLocaleError,
} from './converter'
import type { RenderCVDocument } from './types'

/**
 * Rebase a relative `basics.image` path from the input file's directory to the
 * output file's directory, so the converted resume still points to the image.
 * URLs and absolute paths are kept as they are.
 *
 * @param image - The image path or URL.
 * @param inputPath - The input file path the image is relative to.
 * @param outputPath - The output file path.
 * @returns The image path relative to the output file.
 */
export function rebaseImagePath(
  image: string,
  inputPath: string,
  outputPath: string
): string {
  if (/^[a-z][a-z0-9+.-]+:/i.test(image) || path.isAbsolute(image)) {
    return image
  }

  return path
    .relative(
      path.dirname(path.resolve(outputPath)),
      path.resolve(path.dirname(inputPath), image)
    )
    .split(path.sep)
    .join('/')
}

/**
 * Generate the output filename by replacing a `.yml`/`.yaml` extension with
 * `.yml`, appending it when the input has some other extension.
 *
 * @param inputPath - The input RenderCV file path.
 * @returns The generated output YAML file path.
 */
export function inferOutputPath(inputPath: string): string {
  if (/\.ya?ml$/i.test(inputPath)) {
    return inputPath.replace(/\.ya?ml$/i, '.yml')
  }

  return `${inputPath}.yml`
}

/**
 * Print the conversion report.
 *
 * @param issues - Every issue encountered during conversion.
 */
export function reportIssues(issues: ConversionIssue[]): void {
  if (issues.length === 0) {
    consola.success('Converted without any loss.')
    return
  }

  const verb = issues.length === 1 ? 'needs' : 'need'

  consola.warn(
    `${issues.length} item${issues.length === 1 ? '' : 's'} ${verb} your attention:`
  )

  for (const issue of issues) {
    consola.log(`  ${chalk.yellow('•')} ${chalk.dim(issue.path)}`)
    consola.log(`    ${issue.message}`)
  }
}

/** Options accepted by the convert command. */
export interface ConvertOptions {
  /** Write the converted resume even when it fails validation or shares its path with the input. */
  force?: boolean
}

/**
 * Convert a RenderCV YAML file to YAMLResume format.
 *
 * @param inputPath - The input RenderCV YAML file path.
 * @param outputPath - The output YAMLResume file path.
 * @param options - Command options.
 * @returns The exit code to use.
 */
export async function convertResumeAction(
  inputPath: string,
  outputPath?: string,
  options: ConvertOptions = {}
): Promise<number> {
  const finalOutputPath = outputPath || inferOutputPath(inputPath)

  if (
    path.resolve(inputPath) === path.resolve(finalOutputPath) &&
    options.force !== true
  ) {
    consola.error(
      'Input and output paths must be different. Pass --force to overwrite the input file.'
    )
    return 1
  }

  if (!fs.existsSync(inputPath)) {
    consola.error(`Input file not found: ${inputPath}`)
    return 1
  }

  consola.info(`Reading RenderCV YAML from: ${inputPath}`)
  const source = fs.readFileSync(inputPath, 'utf-8')

  let document: RenderCVDocument

  try {
    // YAML is a superset of JSON, so `yaml.parse` accepts either format.
    document = yaml.parse(source) as RenderCVDocument
  } catch (error) {
    consola.error(`Failed to parse YAML: ${(error as Error).message}`)
    return 1
  }

  if (document === null || typeof document !== 'object') {
    consola.error('The input file is empty or does not contain a YAML mapping.')
    return 1
  }

  if (document.cv === undefined || document.cv === null) {
    consola.error(
      'No `cv` block found. A RenderCV file must have a top-level `cv` key.'
    )
    return 1
  }

  consola.info('Converting RenderCV to YAMLResume format...')

  let conversion: ReturnType<typeof convertRenderCVDocument>

  try {
    conversion = convertRenderCVDocument(document)
  } catch (error) {
    if (error instanceof UnsupportedLocaleError) {
      consola.warn(error.message)
    } else {
      consola.error(`Conversion failed: ${(error as Error).message}`)
    }
    return 1
  }

  const { resume, issues } = conversion
  reportIssues(issues)

  const basics = resume.content.basics
  if (basics?.image) {
    basics.image = rebaseImagePath(basics.image, inputPath, finalOutputPath)
  }

  const validation = ResumeSchema.safeParse(resume)

  if (!validation.success) {
    const messages = validation.error.issues.map(
      (issue) => `${issue.path.join('.')}: ${issue.message}`
    )

    consola.error('The converted resume does not validate:')
    for (const message of messages) {
      consola.log(`  ${chalk.red('•')} ${message}`)
    }

    if (options.force !== true) {
      consola.error(
        'Nothing was written. Fix the issues above, or re-run with --force to write the file anyway.'
      )
      return 1
    }

    consola.warn('Writing the file anyway because --force was given.')
  }

  const outputDir = path.dirname(finalOutputPath)

  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true })
  }

  const preamble = [
    '# yaml-language-server: $schema=https://yamlresume.dev/schema.json',
    '#',
    '# This resume was converted from a RenderCV file by rendercv2yamlresume.',
    '# Review the conversion report before relying on it:',
    '# see https://yamlresume.dev/docs/ecosystem/rendercv2yamlresume',
    '',
    '---',
  ].join('\n')

  fs.writeFileSync(
    finalOutputPath,
    `${preamble}\n${yaml.stringify(resume, { indent: 2 })}`,
    'utf-8'
  )

  consola.success('Conversion completed!')
  consola.info(`${chalk.green('✓')} RenderCV:   ${inputPath}`)
  consola.info(`${chalk.green('✓')} YAMLResume: ${finalOutputPath}`)

  return 0
}

/**
 * Build the `rendercv2yamlresume` command.
 *
 * @returns The configured Commander program.
 */
export function createProgram(): Command {
  const program = new Command()

  program
    .name('rendercv2yamlresume')
    .description('Convert a RenderCV YAML file to YAMLResume format')
    .version(packageJson.version)
    .argument('<input-file>', 'Input RenderCV YAML file path')
    .argument('[output-file]', 'Output YAMLResume file path')
    .option(
      '-f, --force',
      'Write the file even if it fails validation or shares its path with the input'
    )
    .action(async (inputPath, outputPath, options) => {
      const code = await convertResumeAction(inputPath, outputPath, options)
      process.exitCode = code
    })

  return program
}
