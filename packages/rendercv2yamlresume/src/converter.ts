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

import {
  DEFAULT_RESUME_LAYOUTS,
  DEFAULT_RESUME_LOCALE,
  getOptionTranslation,
  isEmptyString,
  isEmptyValue,
  LOCALE_LANGUAGE_OPTIONS,
  type Resume,
  type SectionID,
} from '@yamlresume/core'

import {
  firstValue,
  mapDate,
  mapDateRange,
  mapDegree,
  mapFluency,
  mapLanguage,
  mapLocale,
  mapLocationString,
  mapNetwork,
} from './mapping'
import type {
  RenderCVCv,
  RenderCVDocument,
  RenderCVEducationEntry,
  RenderCVEntry,
  RenderCVExperienceEntry,
  RenderCVNormalEntry,
  RenderCVOneLineEntry,
  RenderCVPublicationEntry,
  RenderCVSection,
} from './types'

/** The minimum length YAMLResume requires for a `summary` field. */
export const SUMMARY_MIN_LENGTH = 16

/** The kind of problem the converter ran into. */
export type ConversionIssueKind =
  | 'section-dropped'
  | 'entry-skipped'
  | 'entry-needs-attention'
  | 'field-dropped'
  | 'value-unmapped'
  | 'layout-dropped'

/** A single problem encountered while converting a document. */
export interface ConversionIssue {
  /** A stable identifier for the kind of problem. */
  kind: ConversionIssueKind
  /** Where in the source document the problem occurred. */
  path: string
  /** A human-readable explanation. */
  message: string
}

export class UnsupportedLocaleError extends Error {
  constructor(locale: string) {
    super(
      `Locale "${locale}" is not supported by YAMLResume. Conversion stopped; no file was written.`
    )
    this.name = 'UnsupportedLocaleError'
  }
}

/** The result of converting a RenderCV document. */
export interface ConversionResult {
  /** Problems encountered during conversion, in document order. */
  issues: ConversionIssue[]
  /** The converted resume, ready for validation. */
  resume: Resume
}

/**
 * Why a single entry could not be converted.
 *
 * Carrying the reason rather than a bare `undefined` is what lets the report
 * name the field that is actually missing. A converter that returns `undefined`
 * for several different causes can only guess at the message, and guessing is
 * how a report ends up blaming the degree when the real problem is `area`.
 */
export type ConversionFailureReason =
  | 'missing-area'
  | 'missing-company'
  | 'missing-institution'
  | 'missing-label'
  | 'missing-name'
  | 'missing-position'
  | 'missing-start-date'
  | 'missing-title'
  | 'text-too-short'
  | 'unmappable-degree'
  | 'unmappable-fluency'
  | 'unmappable-language'

/** A conversion failure, carrying the field or value that blocked it. */
export interface ConversionFailure {
  /** Which field or value blocked the conversion. */
  reason: ConversionFailureReason
  /** The offending value, when the reason is about a specific one. */
  detail?: string
}

/**
 * The outcome of converting one entry.
 *
 * Discriminated with `in` rather than an `ok: boolean` literal, because this
 * repository compiles with `strictNullChecks: false` and boolean literals do
 * not narrow a union under that setting.
 */
export type ConversionOutcome<T> = { value: T } | { error: ConversionFailure }

/** Build a successful outcome. */
function converted<T>(value: T): ConversionOutcome<T> {
  return { value }
}

/** Build a failed outcome. */
function failed(
  reason: ConversionFailureReason,
  detail?: string
): ConversionOutcome<never> {
  return { error: { reason, detail } }
}

/**
 * Turn a failure into the sentence shown in the conversion report.
 *
 * @param failure - The failure to describe.
 * @returns The report message.
 */
export function describeFailure(failure: ConversionFailure): string {
  switch (failure.reason) {
    case 'missing-area':
      return 'Education entry dropped: `area` is required. The degree itself mapped fine, so only this field needs adding.'
    case 'missing-company':
      return 'Experience entry dropped: `company` is required.'
    case 'missing-institution':
      return 'Education entry dropped: `institution` is required.'
    case 'missing-label':
      return 'One-line entry dropped: `label` is required.'
    case 'missing-name':
      return 'Entry dropped: `name` is required.'
    case 'missing-position':
      return 'Experience entry dropped: `position` is required.'
    case 'missing-start-date':
      return 'Project entry dropped: YAMLResume requires a `startDate`, and this entry has neither `start_date` nor `date`.'
    case 'missing-title':
      return 'Publication entry dropped: `title` is required.'
    case 'text-too-short':
      return 'Entry dropped: the text is too short to carry any content.'
    case 'unmappable-degree':
      return `Education entry dropped: the degree "${
        failure.detail ?? ''
      }" has no counterpart in YAMLResume's fixed degree list.`
    case 'unmappable-fluency':
      return `Language entry dropped: the fluency "${
        failure.detail ?? ''
      }" has no counterpart in YAMLResume's fixed fluency list.`
    case 'unmappable-language':
      return `Language entry dropped: the language "${
        failure.detail ?? ''
      }" has no counterpart in YAMLResume's fixed language list.`
  }
}

function normalizeSectionTitle(title: string): string {
  return title
    .normalize('NFKC')
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
}

/**
 * Section titles that map straight onto a YAMLResume section key.
 *
 * RenderCV lets the author name sections anything, so this table covers the
 * names that appear in RenderCV's own samples plus the obvious synonyms.
 * Anything else is dropped with an issue: YAMLResume has no way to express an
 * arbitrary section.
 */
const SECTION_ALIASES: Record<string, SectionID> = {
  education: 'education',
  'education and training': 'education',
  experience: 'work',
  work: 'work',
  employment: 'work',
  'professional experience': 'work',
  'work experience': 'work',
  projects: 'projects',
  'personal projects': 'projects',
  publications: 'publications',
  skills: 'skills',
  'technical skills': 'skills',
  languages: 'languages',
  interests: 'interests',
  awards: 'awards',
  honors: 'awards',
  honours: 'awards',
  'selected honors': 'awards',
  'honors and awards': 'awards',
  certificates: 'certificates',
  certifications: 'certificates',
  volunteer: 'volunteer',
  'volunteer experience': 'volunteer',
  references: 'references',
}

const ALIASED_SECTION_IDS = [...new Set(Object.values(SECTION_ALIASES))]

for (const locale of LOCALE_LANGUAGE_OPTIONS) {
  for (const sectionId of ALIASED_SECTION_IDS) {
    const title = getOptionTranslation(locale, 'sections', sectionId)
    SECTION_ALIASES[normalizeSectionTitle(title)] = sectionId
  }
}

/**
 * Resolve a RenderCV section title onto a YAMLResume section key.
 *
 * RenderCV titles are arbitrary, and its own samples mix `selected_honors` with
 * spaced titles, so underscores and repeated whitespace are normalized before
 * lookup. Canonical translated titles from every YAMLResume locale are included.
 *
 * @param title - The arbitrary section title from RenderCV.
 * @returns The matching section key, or `undefined` when there is none.
 */
export function mapSectionTitle(title: string): SectionID | undefined {
  return SECTION_ALIASES[normalizeSectionTitle(title)]
}

/**
 * Join a RenderCV `summary` and `highlights` pair into a single `summary`.
 *
 * YAMLResume has one rich-text field where RenderCV has two, so the highlights
 * become a Markdown unordered list appended after the summary.
 *
 * @param summary - The RenderCV summary, if any.
 * @param highlights - The RenderCV highlights, if any.
 * @returns The merged summary, or an empty string when both are empty.
 */
export function mergeSummaryAndHighlights(
  summary?: string | null,
  highlights?: (string | null)[] | null
): string {
  const parts: string[] = []
  const normalizedSummary = (summary ?? '').trim()

  if (!isEmptyString(normalizedSummary)) {
    parts.push(normalizedSummary)
  }

  const bullets = (highlights ?? [])
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter((item) => !isEmptyString(item))
    .map((item) => `- ${item}`)

  if (bullets.length > 0) {
    parts.push(bullets.join('\n'))
  }

  return parts.join('\n\n')
}

/**
 * Detect the RenderCV entry type of a raw entry.
 *
 * RenderCV infers the type from the fields unique to each entry class, so the
 * checks below mirror RenderCV's own characteristic fields. Education entries
 * are matched on any of `institution`, `area` or `degree`: RenderCV treats all
 * three as characteristic, and a document that omits `institution` is still an
 * education entry rather than a generic one. Matching only on `institution`
 * used to misreport such entries as `NormalEntry`.
 *
 * @param entry - A raw entry from a RenderCV section.
 * @returns A label for the entry type.
 */
export function detectEntryType(entry: RenderCVEntry): string {
  if (typeof entry === 'string') {
    return 'TextEntry'
  }

  if ('company' in entry || 'position' in entry) {
    return 'ExperienceEntry'
  }

  if ('institution' in entry || 'area' in entry || 'degree' in entry) {
    return 'EducationEntry'
  }

  if (
    'title' in entry ||
    'authors' in entry ||
    'journal' in entry ||
    'doi' in entry
  ) {
    return 'PublicationEntry'
  }

  if ('label' in entry && 'details' in entry) {
    return 'OneLineEntry'
  }

  if ('bullet' in entry) {
    return 'BulletEntry'
  }

  if ('reversed_number' in entry) {
    return 'ReversedNumberedEntry'
  }

  if ('number' in entry) {
    return 'NumberedEntry'
  }

  return 'NormalEntry'
}

/**
 * Read the plain text out of an entry that is a single string.
 *
 * @param entry - A RenderCV entry that holds one piece of text.
 * @returns The trimmed text, or an empty string.
 */
export function readStringEntry(entry: RenderCVEntry): string {
  if (typeof entry === 'string') {
    return entry.trim()
  }

  if ('bullet' in entry) {
    return (entry.bullet ?? '').trim()
  }

  if ('reversed_number' in entry) {
    return (entry.reversed_number ?? '').trim()
  }

  if ('number' in entry) {
    return (entry.number ?? '').trim()
  }

  return ''
}

/**
 * Build the date and summary fields shared by the dated entry types.
 *
 * A RenderCV entry may carry either a single `date` or a `start_date` /
 * `end_date` range. YAMLResume only has the range, so a single date becomes a
 * `startDate` and `present` is dropped because an empty `endDate` already means
 * "present".
 *
 * @param entry - An entry carrying a date range.
 * @returns The shared fields YAMLResume expects.
 */
function convertDatedFields(entry: {
  date?: string | number | null
  end_date?: string | number | null
  highlights?: (string | null)[] | null
  start_date?: string | number | null
  summary?: string | null
}) {
  const hasRange =
    (entry.start_date !== null && entry.start_date !== undefined) ||
    (entry.end_date !== null && entry.end_date !== undefined)
  const singleDate = mapDate(entry.date)
  const dates = hasRange
    ? mapDateRange(entry.start_date, entry.end_date)
    : singleDate === undefined
      ? {}
      : { startDate: singleDate }
  const summary = mergeSummaryAndHighlights(entry.summary, entry.highlights)

  return {
    ...dates,
    ...(isEmptyString(summary) ? {} : { summary }),
  }
}

/**
 * Report an entry whose summary is too short for YAMLResume to accept.
 *
 * @param issues - The issue collector.
 * @param path - The source path of the entry.
 * @param summary - The summary that was produced.
 */
function checkSummary(
  issues: ConversionIssue[],
  path: string,
  summary: string
): void {
  if (summary.trim().length >= SUMMARY_MIN_LENGTH) {
    return
  }

  issues.push({
    kind: 'entry-needs-attention',
    path,
    message: `This entry has a ${summary.trim().length} character summary. YAMLResume requires at least ${SUMMARY_MIN_LENGTH} characters, so you must expand it before the resume will validate.`,
  })
}

/**
 * A work item as the converter can build it.
 *
 * YAMLResume requires `startDate` and `summary`, but RenderCV entries may omit
 * both, so the converter produces a partial item and reports what is missing
 * rather than inventing values.
 */
export type ConvertedWorkItem = {
  name: string
  position: string
  startDate?: string
  endDate?: string
  summary?: string
}

/**
 * Convert a RenderCV `ExperienceEntry` into a YAMLResume work item.
 *
 * @param entry - The RenderCV entry.
 * @returns The work item, or `undefined` when `company`/`position` is missing.
 */
export function convertExperience(
  entry: RenderCVExperienceEntry
): ConversionOutcome<ConvertedWorkItem> {
  const name = (entry.company ?? '').trim()
  const position = (entry.position ?? '').trim()

  if (isEmptyString(name)) {
    return failed('missing-company')
  }

  if (isEmptyString(position)) {
    return failed('missing-position')
  }

  return converted({
    name,
    position,
    ...convertDatedFields(entry),
  })
}

/**
 * Convert a RenderCV `EducationEntry` into a YAMLResume education item.
 *
 * @param entry - The RenderCV entry.
 * @returns The education item, or `undefined` when a required field is missing
 * or the free-form degree has no counterpart in YAMLResume's vocabulary.
 */
export function convertEducation(
  entry: RenderCVEducationEntry
): ConversionOutcome<NonNullable<Resume['content']['education']>[number]> {
  const institution = (entry.institution ?? '').trim()
  const area = (entry.area ?? '').trim()
  const rawDegree = (entry.degree ?? '').trim()
  const degree = mapDegree(rawDegree)

  if (isEmptyString(institution)) {
    return failed('missing-institution')
  }

  if (isEmptyString(area)) {
    return failed('missing-area')
  }

  if (degree === undefined) {
    return failed('unmappable-degree', rawDegree || '(empty)')
  }

  return converted({
    institution,
    area,
    degree,
    ...convertDatedFields(entry),
  })
}

/**
 * Convert a RenderCV `PublicationEntry` into a YAMLResume publication item.
 *
 * @param entry - The RenderCV entry.
 * @returns The publication item, or `undefined` when the title is missing.
 */
export function convertPublication(
  entry: RenderCVPublicationEntry
): ConversionOutcome<NonNullable<Resume['content']['publications']>[number]> {
  const name = (entry.title ?? '').trim()

  if (isEmptyString(name)) {
    return failed('missing-title')
  }

  const doi = (entry.doi ?? '').trim()
  const journal = (entry.journal ?? '').trim()
  const url =
    firstValue(entry.url) ??
    (isEmptyString(doi) ? undefined : `https://doi.org/${doi}`)
  const summary = (entry.summary ?? '').trim()
  // PublicationEntry carries a single `date`, which maps onto `releaseDate`
  // rather than onto either end of a range.
  const releaseDate = mapDate(entry.date)
  const authors = (entry.authors ?? [])
    .filter((author) => !isEmptyString(author))
    .join(', ')

  return converted({
    name,
    // YAMLResume requires a publisher. RenderCV's `journal` is the closest
    // concept; fall back to the author list rather than inventing an issuer.
    publisher: isEmptyString(journal)
      ? isEmptyString(authors)
        ? 'Unknown'
        : authors
      : journal,
    ...(isEmptyString(summary) ? {} : { summary }),
    ...(url === undefined ? {} : { url }),
    ...(releaseDate === undefined ? {} : { releaseDate }),
  })
}

/**
 * Convert a RenderCV `NormalEntry` into a YAMLResume project item.
 *
 * RenderCV names may embed a Markdown link (`[Name](url)`); YAMLResume keeps the
 * URL in a separate field, so the link is split apart.
 *
 * @param entry - The RenderCV entry.
 * @returns The project item, or `undefined` when a required field is missing.
 */
export function convertNormalEntry(
  entry: RenderCVNormalEntry
): ConversionOutcome<NonNullable<Resume['content']['projects']>[number]> {
  const rawName = (entry.name ?? '').trim()

  if (isEmptyString(rawName)) {
    return failed('missing-name')
  }

  const linkMatch = /^\[(?<text>[^\]]+)\]\((?<url>[^)]+)\)$/.exec(rawName)
  // The regex requires at least one character inside the brackets, so `name`
  // cannot be empty once `rawName` has passed the check above.
  const name = (linkMatch?.groups?.text ?? rawName).trim()
  const url = linkMatch?.groups?.url

  const summary = mergeSummaryAndHighlights(entry.summary, entry.highlights)
  const { startDate, endDate } = mapDateRange(entry.start_date, entry.end_date)
  // YAMLResume has only a date range, so a single RenderCV `date` becomes the
  // start of that range. RenderCV's own samples use this for undated projects.
  const fallbackStart = startDate ?? mapDate(entry.date)

  // YAMLResume requires a start date for projects.
  if (fallbackStart === undefined) {
    return failed('missing-start-date')
  }

  return converted({
    name,
    startDate: fallbackStart,
    summary,
    ...(endDate === undefined ? {} : { endDate }),
    ...(url === undefined ? {} : { url }),
  })
}

function splitKeywords(value: string | null | undefined): string[] {
  return (value ?? '')
    .split(',')
    .map((keyword) => keyword.trim())
    .filter((keyword) => !isEmptyString(keyword))
}

/**
 * Convert a RenderCV `OneLineEntry` into a YAMLResume skill item.
 *
 * @param entry - The RenderCV entry.
 * @returns The skill item, or `undefined` when the label is missing.
 */
export function convertOneLineEntry(
  entry: RenderCVOneLineEntry
): ConversionOutcome<NonNullable<Resume['content']['skills']>[number]> {
  const name = (entry.label ?? '').trim()

  if (isEmptyString(name)) {
    return failed('missing-label')
  }

  const keywords = splitKeywords(entry.details)

  return converted({
    name,
    // One-line entries carry no proficiency level, and YAMLResume requires one.
    // `Intermediate` is the neutral middle of the vocabulary.
    level: 'Intermediate',
    ...(keywords.length === 0 ? {} : { keywords }),
  })
}

/** Convert a one-line entry into an interest item. */
export function convertInterest(
  entry: RenderCVOneLineEntry
): ConversionOutcome<NonNullable<Resume['content']['interests']>[number]> {
  const name = (entry.label ?? '').trim()

  if (isEmptyString(name)) {
    return failed('missing-label')
  }

  const keywords = splitKeywords(entry.details)

  return converted({
    name,
    ...(keywords.length === 0 ? {} : { keywords }),
  })
}

/** Convert a one-line entry into a language item. */
export function convertLanguage(
  entry: RenderCVOneLineEntry
): ConversionOutcome<NonNullable<Resume['content']['languages']>[number]> {
  const rawLanguage = (entry.label ?? '').trim()
  const rawFluency = (entry.details ?? '').trim()
  const language = mapLanguage(rawLanguage)

  if (language === undefined) {
    return failed('unmappable-language', rawLanguage || '(empty)')
  }

  const fluency = mapFluency(rawFluency)

  if (fluency === undefined) {
    return failed('unmappable-fluency', rawFluency || '(empty)')
  }

  return converted({ language, fluency })
}

/** Convert a one-line entry into a reference item. */
export function convertReference(
  entry: RenderCVOneLineEntry
): ConversionOutcome<NonNullable<Resume['content']['references']>[number]> {
  const name = (entry.label ?? '').trim()

  if (isEmptyString(name)) {
    return failed('missing-label')
  }

  return converted({ name, summary: (entry.details ?? '').trim() })
}

/** Convert a normal entry into a certificate item. */
export function convertCertificate(
  entry: RenderCVNormalEntry
): ConversionOutcome<NonNullable<Resume['content']['certificates']>[number]> {
  const rawName = (entry.name ?? '').trim()

  if (isEmptyString(rawName)) {
    return failed('missing-name')
  }

  const linkMatch = /^\[(?<text>[^\]]+)\]\((?<url>[^)]+)\)$/.exec(rawName)
  const name = (linkMatch?.groups?.text ?? rawName).trim()
  const url = linkMatch?.groups?.url
  const date = mapDate(entry.date)

  return converted({
    name,
    issuer: 'Unknown',
    ...(date === undefined ? {} : { date }),
    ...(url === undefined ? {} : { url }),
  })
}

/** Convert an experience entry into a volunteer item. */
export function convertVolunteer(
  entry: RenderCVExperienceEntry
): ConversionOutcome<
  Omit<ConvertedWorkItem, 'name'> & { organization: string }
> {
  const outcome = convertExperience(entry)

  if ('error' in outcome) {
    return outcome
  }

  const { name, ...fields } = outcome.value

  return converted({ organization: name, ...fields })
}

/**
 * Convert a bare bullet or text entry into a YAMLResume award item.
 *
 * RenderCV's sample CVs put bullet entries under a `selected_honors` section.
 * YAMLResume's `awards` section wants an `awarder` as well, which the source
 * text does not carry, so a placeholder is used and the caller reports it for
 * the author to fill in.
 *
 * @param text - The bullet text.
 * @returns The award item, or `undefined` when the text is too short to be one.
 */
export function convertBulletToAward(
  text: string
): ConversionOutcome<NonNullable<Resume['content']['awards']>[number]> {
  const trimmed = text.trim()

  if (trimmed.length < 2) {
    return failed('text-too-short')
  }

  // A trailing `(2024)` or `(2020 – 2023)` is the award date, not part of the
  // title, so lift it out.
  const match = /^(?<title>.*?)\s*\((?<date>[^()]+)\)\s*$/.exec(trimmed)
  const title = (match?.groups?.title ?? trimmed).trim()
  const rawDate = match?.groups?.date?.trim()
  // YAMLResume requires a date that `Date.parse` understands, and RenderCV's
  // samples use year ranges such as `2020 – 2023`, which it does not. Keep the
  // range inside the title instead of emitting an invalid date.
  if (rawDate === undefined || Number.isNaN(Date.parse(rawDate))) {
    return converted({
      title: trimmed,
      awarder: 'Unknown',
    })
  }

  return converted({
    title,
    awarder: 'Unknown',
    date: rawDate,
  })
}

/**
 * Convert one RenderCV entry for a given YAMLResume section.
 *
 * Every path either returns a converted item or records an issue; an entry is
 * never dropped silently. The `outcome` helper is what enforces that: it takes
 * the converter's failure reason and turns it into a message that names the
 * field which actually blocked the conversion.
 *
 * @param sectionId - The YAMLResume section key.
 * @param entry - The RenderCV entry.
 * @param issues - The issue collector.
 * @param path - The source path of the entry.
 * @returns The converted item, or `undefined` when the entry was dropped.
 */
function convertEntry(
  sectionId: SectionID,
  entry: RenderCVEntry,
  issues: ConversionIssue[],
  path: string
): unknown {
  const entryType = detectEntryType(entry)

  if (typeof entry !== 'string' && 'location' in entry) {
    const location = (entry.location ?? '').trim()

    if (!isEmptyString(location)) {
      issues.push({
        kind: 'field-dropped',
        path: `${path}.location`,
        message: `The entry location "${location}" was dropped because YAMLResume's ${sectionId} items have no location field.`,
      })
    }
  }

  /**
   * Record the failure and return nothing.
   *
   * @param failure - The failure to report.
   * @returns Always `undefined`.
   */
  const drop = (failure: ConversionFailure) => {
    issues.push({
      kind: 'entry-skipped',
      path,
      message: describeFailure(failure),
    })
    return undefined
  }

  /**
   * Record a failure identified only by its reason.
   *
   * @param reason - Which field or value blocked the conversion.
   * @returns Always `undefined`.
   */
  const dropReason = (reason: ConversionFailureReason) => drop({ reason })

  if (sectionId === 'education' && entryType === 'EducationEntry') {
    const outcome = convertEducation(entry as RenderCVEducationEntry)
    if ('error' in outcome) {
      return drop(outcome.error)
    }
    return outcome.value
  }

  if (sectionId === 'work' && entryType === 'ExperienceEntry') {
    const outcome = convertExperience(entry as RenderCVExperienceEntry)

    if ('error' in outcome) {
      return drop(outcome.error)
    }

    checkSummary(issues, path, outcome.value.summary ?? '')
    return outcome.value
  }

  if (sectionId === 'publications' && entryType === 'PublicationEntry') {
    const publication = entry as RenderCVPublicationEntry
    const outcome = convertPublication(publication)
    if ('error' in outcome) {
      return drop(outcome.error)
    }

    const authors = (publication.authors ?? []).filter(
      (author) => !isEmptyString(author)
    )
    const journal = (publication.journal ?? '').trim()

    if (authors.length > 0) {
      issues.push({
        kind: isEmptyString(journal)
          ? 'entry-needs-attention'
          : 'field-dropped',
        path: `${path}.authors`,
        message: isEmptyString(journal)
          ? 'The publication has no journal, so its author list was used as the publisher. Review this fallback.'
          : 'The publication authors were dropped because YAMLResume has no authors field.',
      })
    } else if (isEmptyString(journal)) {
      issues.push({
        kind: 'entry-needs-attention',
        path,
        message:
          'The publication was converted with `publisher: Unknown`. Fill in the publisher.',
      })
    }

    return outcome.value
  }

  if (sectionId === 'skills' && entryType === 'OneLineEntry') {
    const outcome = convertOneLineEntry(entry as RenderCVOneLineEntry)
    if ('error' in outcome) {
      return drop(outcome.error)
    }

    issues.push({
      kind: 'entry-needs-attention',
      path,
      message: `The skill "${outcome.value.name}" was assigned \`level: Intermediate\` because RenderCV one-line entries have no proficiency level. Review this placeholder.`,
    })
    return outcome.value
  }

  if (sectionId === 'languages' && entryType === 'OneLineEntry') {
    const outcome = convertLanguage(entry as RenderCVOneLineEntry)
    if ('error' in outcome) {
      return drop(outcome.error)
    }
    return outcome.value
  }

  if (sectionId === 'interests' && entryType === 'OneLineEntry') {
    const outcome = convertInterest(entry as RenderCVOneLineEntry)
    if ('error' in outcome) {
      return drop(outcome.error)
    }
    return outcome.value
  }

  if (sectionId === 'references' && entryType === 'OneLineEntry') {
    const outcome = convertReference(entry as RenderCVOneLineEntry)
    if ('error' in outcome) {
      return drop(outcome.error)
    }

    checkSummary(issues, path, outcome.value.summary)
    return outcome.value
  }

  if (sectionId === 'certificates' && entryType === 'NormalEntry') {
    const outcome = convertCertificate(entry as RenderCVNormalEntry)
    if ('error' in outcome) {
      return drop(outcome.error)
    }

    issues.push({
      kind: 'entry-needs-attention',
      path,
      message: `The certificate "${outcome.value.name}" was converted with \`issuer: Unknown\`. Fill in the issuing organisation.`,
    })
    return outcome.value
  }

  if (sectionId === 'volunteer' && entryType === 'ExperienceEntry') {
    const outcome = convertVolunteer(entry as RenderCVExperienceEntry)
    if ('error' in outcome) {
      return drop(outcome.error)
    }

    checkSummary(issues, path, outcome.value.summary ?? '')
    return outcome.value
  }

  if (sectionId === 'projects' && entryType === 'NormalEntry') {
    const outcome = convertNormalEntry(entry as RenderCVNormalEntry)

    if ('error' in outcome) {
      return drop(outcome.error)
    }

    checkSummary(issues, path, outcome.value.summary)
    return outcome.value
  }

  if (sectionId === 'awards') {
    const text = readStringEntry(entry)

    if (isEmptyString(text)) {
      // An awards entry with no readable text has nothing to build an award
      // from, and saying so is more useful than the generic fall-through.
      return dropReason('text-too-short')
    }

    const outcome = convertBulletToAward(text)

    if ('error' in outcome) {
      return drop(outcome.error)
    }

    issues.push({
      kind: 'entry-needs-attention',
      path,
      message: `The award "${outcome.value.title}" was converted with \`awarder: Unknown\`, because the source entry carried only free text. Fill in the issuing organisation.`,
    })
    return outcome.value
  }

  const text = readStringEntry(entry)
  const detail = isEmptyString(text) ? '' : ` The original text was: "${text}"`

  issues.push({
    kind: 'entry-skipped',
    path,
    message: `Dropped a ${entryType}: YAMLResume's \`${sectionId}\` section expects a structured item, and there is no lossless way to build one from this entry.${detail}`,
  })

  return undefined
}

/**
 * Convert RenderCV's arbitrary `sections` map into YAMLResume's fixed keys.
 *
 * @param sections - The RenderCV sections map.
 * @param issues - The issue collector.
 * @returns The converted content sections.
 */
export function convertSections(
  sections: Record<string, RenderCVSection> | null | undefined,
  issues: ConversionIssue[]
): Partial<Resume['content']> {
  const content: Record<string, unknown> = {}

  if (isEmptyValue(sections)) {
    return content as Partial<Resume['content']>
  }

  for (const [title, entries] of Object.entries(
    sections as Record<string, RenderCVSection>
  )) {
    if (!Array.isArray(entries) || entries.length === 0) {
      continue
    }

    const sectionId = mapSectionTitle(title)

    if (sectionId === undefined) {
      issues.push({
        kind: 'section-dropped',
        path: `cv.sections.${title}`,
        message: `Section "${title}" was dropped: YAMLResume accepts only its fixed set of section keys, and this title has no mapping. Its ${entries.length} entr${
          entries.length === 1 ? 'y' : 'ies'
        } were not converted.`,
      })
      continue
    }

    const converted: unknown[] = []

    entries.forEach((entry, index) => {
      const item = convertEntry(
        sectionId,
        entry,
        issues,
        `cv.sections.${title}[${index}]`
      )

      if (item !== undefined) {
        converted.push(item)
      }
    })

    if (converted.length === 0) {
      continue
    }

    // Two RenderCV sections can map onto the same YAMLResume key (for example
    // `experience` and `work`), so append instead of overwriting.
    const existing = content[sectionId]
    content[sectionId] = Array.isArray(existing)
      ? [...(existing as unknown[]), ...converted]
      : converted
  }

  return content as Partial<Resume['content']>
}

function firstHeaderValue(
  field: 'email' | 'phone' | 'website',
  value: string | string[] | null | undefined,
  issues: ConversionIssue[]
): string | undefined {
  const first = firstValue(value)

  if (Array.isArray(value)) {
    const values = value
      .map((item) => String(item ?? '').trim())
      .filter((item) => !isEmptyString(item))

    if (values.length > 1) {
      issues.push({
        kind: 'field-dropped',
        path: `cv.${field}`,
        message: `Only the first ${field} value was kept. The additional values were dropped: ${values
          .slice(1)
          .map((item) => `"${item}"`)
          .join(', ')}.`,
      })
    }
  }

  return first
}

/**
 * Convert the RenderCV header block into `basics`, `location` and `profiles`.
 *
 * @param cv - The RenderCV `cv` block.
 * @param issues - The issue collector.
 * @returns The converted header content.
 */
export function convertHeader(
  cv: RenderCVCv,
  issues: ConversionIssue[]
): Partial<Resume['content']> {
  const content: Partial<Resume['content']> = {}

  const name = (cv.name ?? '').trim()

  if (!isEmptyString(name)) {
    const headline = (cv.headline ?? '').trim()
    const email = firstHeaderValue('email', cv.email, issues)
    const phone = firstHeaderValue('phone', cv.phone, issues)
    const url = firstHeaderValue('website', cv.website, issues)

    content.basics = {
      name,
      ...(isEmptyString(headline) ? {} : { headline }),
      ...(email === undefined ? {} : { email }),
      ...(phone === undefined ? {} : { phone }),
      ...(url === undefined ? {} : { url }),
    }
  }

  const location = mapLocationString(cv.location)

  if (location !== undefined) {
    content.location = location
  }

  const profiles: { network: string; username: string }[] = []

  for (const [index, social] of (cv.social_networks ?? []).entries()) {
    const network = mapNetwork((social.network ?? '').trim())
    const username = (social.username ?? '').trim()

    if (network === undefined) {
      issues.push({
        kind: 'value-unmapped',
        path: `cv.social_networks[${index}]`,
        message: `Social network "${
          social.network ?? ''
        }" is not part of YAMLResume's fixed network list, so this profile was dropped.`,
      })
      continue
    }

    if (isEmptyString(username)) {
      issues.push({
        kind: 'field-dropped',
        path: `cv.social_networks[${index}].username`,
        message: `The ${network} profile was dropped because its username is empty.`,
      })
      continue
    }

    profiles.push({ network, username })
  }

  if (profiles.length > 0) {
    content.profiles = profiles as Resume['content']['profiles']
  }

  ;(cv.custom_connections ?? []).forEach((connection, index) => {
    issues.push({
      kind: 'field-dropped',
      path: `cv.custom_connections[${index}]`,
      message: `Custom connection "${
        connection.placeholder ?? ''
      }" was dropped: YAMLResume's header has no equivalent slot.`,
    })
  })

  if (!isEmptyValue(cv.photo)) {
    issues.push({
      kind: 'field-dropped',
      path: 'cv.photo',
      message:
        'The profile photo was dropped: YAMLResume does not support one.',
    })
  }

  return content
}

/**
 * Convert a RenderCV document into a YAMLResume resume.
 *
 * The conversion is best-effort: anything YAMLResume cannot express is dropped
 * and reported in {@link ConversionResult.issues} rather than throwing, so a
 * migration can proceed while the author decides what to do about each item.
 * An unsupported locale is the exception because YAMLResume cannot render the
 * document's interface text correctly.
 *
 * @param document - The parsed RenderCV YAML document.
 * @returns The converted resume and every issue encountered.
 * @throws UnsupportedLocaleError when the requested locale has no equivalent.
 */
export function convertRenderCVDocument(
  document: RenderCVDocument
): ConversionResult {
  const localeName = (document.locale?.language ?? '').trim()
  const language = isEmptyString(localeName) ? undefined : mapLocale(localeName)

  if (!isEmptyString(localeName) && language === undefined) {
    throw new UnsupportedLocaleError(localeName)
  }

  const issues: ConversionIssue[] = []
  const cv = document.cv ?? {}

  const content = {
    ...convertSections(cv.sections, issues),
    ...convertHeader(cv, issues),
  } as Record<string, unknown>

  // YAMLResume requires `education`, so emit an empty list rather than leaving
  // the key absent and failing validation with a confusing type error.
  if (content.education === undefined) {
    content.education = []
  }

  if (!isEmptyValue(document.design)) {
    issues.push({
      kind: 'layout-dropped',
      path: 'design',
      message:
        'The RenderCV `design` block was dropped: YAMLResume configures layout under `layouts[]` and does not share RenderCV theme options.',
    })
  }

  if (!isEmptyValue(document.settings)) {
    issues.push({
      kind: 'layout-dropped',
      path: 'settings',
      message:
        'The RenderCV `settings` block was dropped: it configures the render command rather than resume data.',
    })
  }

  return {
    issues,
    resume: {
      content,
      locale: language === undefined ? DEFAULT_RESUME_LOCALE : { language },
      layouts: DEFAULT_RESUME_LAYOUTS,
    } as Resume,
  }
}
