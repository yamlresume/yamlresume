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
import {
  ACCENT_LOW_CONTRAST_THRESHOLD,
  DEFAULT_RESUME_LAYOUTS,
  getErrorMessage,
  getLayoutAccentColor,
  getResumeRenderer,
  isLowContrastOnWhite,
  joinNonEmptyString,
  type Logger,
  type Resume,
  type ResumeAssets,
  resolveLayoutAccentHex,
  YAMLResumeError,
} from '@yamlresume/core'
import { getLocalImagePath, loadResumeImage } from './image'
import { readResumeFile } from './read'
import {
  compileLaTeX,
  compileTypst,
  getPdfPath,
  getTypstPdfPath,
  LATEX_COMPILE_TIMEOUT,
} from './utils'

/**
 * Options for building resume outputs.
 */
export interface BuildResumeFileOptions {
  // Whether to generate PDF output from LaTeX/Typst. Defaults to true.
  pdf?: boolean
  // Whether to validate the resume against the schema before building. Defaults
  // to true.
  validate?: boolean
  // Optional output directory for generated files. If not specified, outputs to
  // current working directory.
  output?: string
  // Timeout in seconds for LaTeX/Typst compilation. Defaults to 30 seconds.
  // Set to 0 to disable timeout.
  timeout?: number
  // Only build layouts using these engines. Defaults to every layout configured
  // in the resume. Throws `NO_MATCHING_LAYOUT` when nothing matches.
  engines?: BuildEngine[]
  // Optional logger for progress messages. If not provided, no logs will be
  // shown.
  logger?: Logger
}

/**
 * A layout that could not be built.
 *
 * Builds are best-effort: one failing layout never prevents the others from
 * being written, so failures are reported alongside the outputs that succeeded.
 */
export interface BuildFailure {
  engine: BuildEngine
  error: unknown
}

/**
 * Result of building resume outputs.
 */
export interface BuildResumeResult {
  outputs: string[]
  failures: BuildFailure[]
  // Absolute path of the local profile image, if the resume references one.
  imagePath?: string
}

/**
 * The engines a resume layout can be built with.
 */
export const BUILD_ENGINES = [
  'docx',
  'html',
  'latex',
  'markdown',
  'typst',
] as const

export type BuildEngine = (typeof BUILD_ENGINES)[number]

type BuildLayout = NonNullable<Resume['layouts']>[number]

interface PlannedOutput {
  layoutIndex: number
  engine: BuildEngine
  sourceExtension: string
  sourcePath: string
  pdfPath?: string
}

const SOURCE_EXTENSIONS: Record<BuildEngine, string> = {
  docx: '.docx',
  html: '.html',
  latex: '.tex',
  markdown: '.md',
  typst: '.typ',
}

/**
 * Check whether a value is a supported build engine.
 *
 * @param engine - The candidate engine name.
 * @returns True if the value is a supported engine.
 */
export function isBuildEngine(engine: string): engine is BuildEngine {
  return (BUILD_ENGINES as readonly string[]).includes(engine)
}

/**
 * Get the base name (without extension) for a layout output.
 *
 * Multiple layouts of the same engine get an index, e.g. `resume.0.tex` and
 * `resume.1.typ`. Single-layout engines keep the historic `<resume>.<ext>`
 * names.
 */
function getOutputBaseName(
  resumePath: string,
  index: number,
  total: number
): string {
  const parts = [path.basename(resumePath.replace(/\.(yaml|yml|json)$/, ''))]

  if (total > 1) {
    parts.push(String(index))
  }

  return parts.join('.')
}

/**
 * Plan every file this build will write.
 *
 * Names are derived up front so we can assert uniqueness before touching the
 * filesystem. This prevents one engine's PDF from silently overwriting
 * another's, now and for any future engine that emits an existing extension.
 */
function planOutputs(
  resumePath: string,
  layouts: BuildLayout[],
  allLayouts: BuildLayout[],
  outputDir?: string
): PlannedOutput[] {
  const totals: Record<BuildEngine, number> = {
    docx: 0,
    html: 0,
    latex: 0,
    markdown: 0,
    typst: 0,
  }
  const indices: Record<BuildEngine, number> = {
    docx: 0,
    html: 0,
    latex: 0,
    markdown: 0,
    typst: 0,
  }
  const pdfEngines = new Set<BuildEngine>()

  for (const layout of layouts) {
    if (!isBuildEngine(layout.engine)) continue
    totals[layout.engine]++
  }

  // PDF disambiguation depends on every layout the resume configures, not just
  // the ones being built. Otherwise `--engine latex` would rename
  // `resume.tex.pdf` to `resume.pdf` and leave the previous full build's file
  // behind as a stale duplicate.
  for (const layout of allLayouts) {
    if (layout.engine === 'latex' || layout.engine === 'typst') {
      pdfEngines.add(layout.engine)
    }
  }

  const multiplePdfEngines = pdfEngines.size > 1
  const outputBaseDir = outputDir ?? path.dirname(resumePath)
  const planned: PlannedOutput[] = []

  for (let layoutIndex = 0; layoutIndex < layouts.length; layoutIndex++) {
    const layout = layouts[layoutIndex]
    if (!layout || !isBuildEngine(layout.engine)) continue

    const engine = layout.engine
    const index = indices[engine]++
    const baseName = getOutputBaseName(resumePath, index, totals[engine])
    const sourceExtension = SOURCE_EXTENSIONS[engine]
    const sourcePath = path.join(outputBaseDir, `${baseName}${sourceExtension}`)
    const defaultPdfPath =
      engine === 'latex'
        ? getPdfPath(sourcePath)
        : engine === 'typst'
          ? getTypstPdfPath(sourcePath)
          : undefined
    // Multiple PDF engines would otherwise both write `<resume>.pdf`. Mirror
    // the source extension instead: `resume.tex` -> `resume.tex.pdf` and
    // `resume.typ` -> `resume.typ.pdf`. Single-engine output keeps the
    // historic `<resume>.pdf` name.
    const pdfPath =
      defaultPdfPath && multiplePdfEngines
        ? `${sourcePath}.pdf`
        : defaultPdfPath

    planned.push({
      layoutIndex,
      engine,
      sourceExtension,
      sourcePath,
      pdfPath,
    })
  }

  const seen = new Set<string>()
  for (const output of planned) {
    const files = [
      output.sourcePath,
      ...(output.pdfPath ? [output.pdfPath] : []),
    ]
    for (const file of files) {
      const normalized = path.resolve(file)
      if (seen.has(normalized)) {
        throw new YAMLResumeError('FILE_CONFLICT', { path: file })
      }
      seen.add(normalized)
    }
  }

  return planned
}

/**
 * Normalize the file extension that can be used in the output file name
 *
 * @param extension - file extension
 * @returns
 */
export function normalizeExtension(extension: string): string {
  switch (extension) {
    case '.docx':
      return 'docx'
    case '.html':
      return 'html'
    case '.md':
      return 'markdown'
    case '.tex':
      return 'tex'
    case '.typ':
      return 'typ'
    default:
      return extension.replace('.', '')
  }
}

/**
 * Shared helper to generate output file from a layout
 */
async function generateOutput(
  resume: Resume,
  layoutIndex: number,
  outputFile: string,
  extension: string,
  assets: ResumeAssets,
  logger?: Logger
): Promise<string> {
  const dir = path.dirname(outputFile)
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true })
  }

  const renderer = getResumeRenderer(resume, layoutIndex, undefined, {
    assets,
  })
  const content = await renderer.render()

  try {
    fs.writeFileSync(outputFile, content)
    logger?.success(
      joinNonEmptyString(
        [
          `Generated resume ${normalizeExtension(extension)} file successfully:`,
          outputFile,
        ],
        ' '
      )
    )
  } catch (_error) {
    throw new YAMLResumeError('FILE_WRITE_ERROR', { path: outputFile })
  }

  return outputFile
}

/**
 * Get `basics.image` when it is a non-empty string. Unvalidated resumes may
 * hold any value there.
 */
function getResumeImage(resume: Resume): string | undefined {
  const image: unknown = resume.content?.basics?.image

  return typeof image === 'string' && image !== '' ? image : undefined
}

/**
 * Get the local profile image file to watch for changes, if any.
 *
 * Remote images and paths that exist but are not files (e.g. a directory,
 * which a watcher would watch recursively) are skipped.
 */
function getWatchedImagePath(
  resume: Resume,
  resumePath: string
): string | undefined {
  const image = getResumeImage(resume)
  const imagePath = image && getLocalImagePath(image, resumePath)

  if (
    !imagePath ||
    (fs.existsSync(imagePath) && !fs.statSync(imagePath).isFile())
  ) {
    return undefined
  }

  return imagePath
}

/**
 * Load the external assets used by the layouts being built.
 *
 * A missing or broken profile image must not fail the build, so errors are
 * logged as warnings and the resume is built without the image.
 *
 * @param resume - The resume being built.
 * @param resumePath - The source resume file path.
 * @param outputDir - Directory the generated files are written to.
 * @param logger - Optional logger for warnings.
 * @returns The loaded assets.
 */
async function loadBuildAssets(
  resume: Resume,
  resumePath: string,
  outputDir: string,
  logger?: Logger
): Promise<ResumeAssets> {
  const image = getResumeImage(resume)
  const showImage = resume.layouts?.some(
    (layout) => layout.advanced?.showImage !== false
  )

  if (!image || !showImage) return {}

  try {
    return { image: await loadResumeImage(image, resumePath, outputDir) }
  } catch (error) {
    logger?.warn(
      joinNonEmptyString(
        [getErrorMessage(error), 'Building without the profile image.'],
        ' '
      )
    )
    return {}
  }
}

/**
 * Report the layouts that failed to build through a logger.
 *
 * Each failure is logged on its own so every engine is surfaced, followed by a
 * one-line summary. The summary is aware of whether anything else was written,
 * so it never claims other layouts succeeded when the build produced nothing.
 *
 * @param failures - The layouts that failed, in build order.
 * @param outputs - The files that were written successfully.
 * @param logger - Optional logger for error and warning messages.
 */
export function logBuildFailures(
  failures: BuildFailure[],
  outputs: string[],
  logger?: Logger
): void {
  if (failures.length === 0) {
    return
  }

  for (const failure of failures) {
    logger?.error(getErrorMessage(failure.error))
  }

  logger?.warn(
    joinNonEmptyString(
      [
        `${failures.length} layout(s) failed to build:`,
        `${failures.map((failure) => failure.engine).join(', ')}.`,
        outputs.length > 0
          ? 'The other layouts were written successfully.'
          : 'No layouts were written.',
      ],
      ' '
    )
  )
}

/**
 * Build a YAML resume into its configured layouts and optional PDFs
 *
 * It first validates the resume against the schema (unless validation is
 * disabled), then iterates through configured layouts to generate outputs.
 *
 * Building is best-effort: a layout that fails is collected in `failures` and
 * the remaining layouts still run, so a missing TeX engine never costs you the
 * HTML, DOCX, or Markdown output.
 *
 * @param resumePath - The source resume file path (YAML, YML, or JSON).
 * @param options - Build options including validation, PDF generation flags,
 * output directory, engine selection, and LaTeX compilation timeout.
 * @returns The generated output paths and any layouts that failed.
 */
export async function buildResumeFile(
  resumePath: string,
  options: BuildResumeFileOptions = {}
): Promise<BuildResumeResult> {
  const {
    pdf = true,
    validate = true,
    timeout = LATEX_COMPILE_TIMEOUT,
    engines = [],
    logger,
  } = options

  const { resume, validated, errors } = readResumeFile(resumePath, { validate })

  if (validated === 'failed' && errors) {
    logger?.warn(
      joinNonEmptyString(
        [
          'Resume schema validation failed for',
          resumePath,
          'continuing to build anyway.',
        ],
        ' '
      )
    )
    for (const error of errors) {
      logger?.warn(`${error.path.join('.')}: ${error.message}`)
    }
  }

  // Fallback to default layout if none provided
  const allLayouts = resume.layouts ?? DEFAULT_RESUME_LAYOUTS

  // Filter before planning outputs so only the requested layouts are rendered.
  // Naming deliberately still looks at `allLayouts`, so output names do not
  // depend on the engine filter.
  const layouts =
    engines.length === 0
      ? allLayouts
      : allLayouts.filter(
          (layout) =>
            isBuildEngine(layout.engine) && engines.includes(layout.engine)
        )

  if (engines.length > 0 && layouts.length === 0) {
    throw new YAMLResumeError('NO_MATCHING_LAYOUT', {
      engines: engines.join(', '),
    })
  }

  // Ensure resume has layouts for the renderer to use
  resume.layouts = layouts

  // Warn (never error) when a layout's accent color may be hard to read on a
  // white background. The vscode HTML template has a dark background, so the
  // check is skipped for it.
  for (const layout of layouts) {
    if (layout.engine === 'markdown') continue
    if (layout.engine === 'html' && layout.template === 'vscode') continue

    const accentColor = getLayoutAccentColor(layout)
    const accentHex = resolveLayoutAccentHex(layout)
    if (accentHex && isLowContrastOnWhite(accentHex)) {
      logger?.warn(
        joinNonEmptyString(
          [
            `The accent color "${accentColor}" for the ${layout.engine} layout`,
            `has low contrast (< ${ACCENT_LOW_CONTRAST_THRESHOLD}:1) on a white background,`,
            'the output may be hard to read.',
          ],
          ' '
        )
      )
    }
  }

  // Plan all output paths up front so cross-engine collisions (notably the
  // LaTeX and Typst PDFs) are resolved before anything is written.
  const plannedOutputs = planOutputs(
    resumePath,
    layouts,
    allLayouts,
    options.output
  )
  const outputs: string[] = []
  const failures: BuildFailure[] = []
  const assets = await loadBuildAssets(
    resume,
    resumePath,
    options.output ?? path.dirname(resumePath),
    logger
  )

  // Best effort: a layout that fails must not stop the remaining layouts. A
  // missing TeX engine, for example, should still leave the HTML, DOCX, and
  // Markdown outputs on disk.
  for (const output of plannedOutputs) {
    try {
      await generateOutput(
        resume,
        output.layoutIndex,
        output.sourcePath,
        output.sourceExtension,
        assets,
        logger
      )
      outputs.push(output.sourcePath)
    } catch (error) {
      failures.push({ engine: output.engine, error })
      continue
    }

    if (pdf !== true || !output.pdfPath) {
      continue
    }

    try {
      if (output.engine === 'latex') {
        await compileLaTeX(
          output.sourcePath,
          options.output,
          timeout,
          logger,
          output.pdfPath
        )
      } else {
        await compileTypst(
          output.sourcePath,
          options.output,
          timeout,
          logger,
          output.pdfPath
        )
      }

      outputs.push(output.pdfPath)
    } catch (error) {
      failures.push({ engine: output.engine, error })
    }
  }

  const imagePath = getWatchedImagePath(resume, resumePath)

  return { outputs, failures, ...(imagePath ? { imagePath } : {}) }
}
