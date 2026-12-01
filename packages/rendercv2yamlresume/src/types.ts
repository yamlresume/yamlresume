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

/**
 * TypeScript interfaces for the RenderCV YAML input format.
 *
 * Based on the Pydantic models in rendercv/schema/models/cv. RenderCV infers an
 * entry type from a table of "characteristic fields", so every entry is typed
 * loosely here and narrowed during conversion.
 *
 * @see https://github.com/rendercv/rendercv/blob/main/src/rendercv/schema/models/cv
 */

/**
 * Fields shared by every entry type that carries a date range.
 */
export type RenderCVEntryWithDate = {
  /** A single date, mutually exclusive with start_date/end_date. */
  date?: string | number | null
  /** `YYYY`, `YYYY-MM` or `YYYY-MM-DD`. */
  start_date?: string | number | null
  /** `YYYY`, `YYYY-MM`, `YYYY-MM-DD` or the literal `present`. */
  end_date?: string | number | null
}

/**
 * Fields shared by the entry types that render as a full block.
 */
export type RenderCVEntryWithComplexFields = RenderCVEntryWithDate & {
  highlights?: (string | null)[] | null
  location?: string | null
  summary?: string | null
}

/**
 * An `ExperienceEntry`: identified by `company` and `position`.
 */
export type RenderCVExperienceEntry = RenderCVEntryWithComplexFields & {
  company: string
  position: string
}

/**
 * An `EducationEntry`: identified by `institution`, `area` and `degree`.
 */
export type RenderCVEducationEntry = RenderCVEntryWithComplexFields & {
  institution: string
  area: string
  degree?: string | null
}

/**
 * A `NormalEntry`: identified by `name` alone.
 */
export type RenderCVNormalEntry = RenderCVEntryWithComplexFields & {
  name: string
}

/**
 * A `PublicationEntry`: identified by `title` and `authors`.
 */
export type RenderCVPublicationEntry = RenderCVEntryWithDate & {
  title: string
  authors: string[]
  doi?: string | null
  journal?: string | null
  summary?: string | null
  url?: string | null
}

/**
 * A `OneLineEntry`: identified by `label` and `details`.
 */
export type RenderCVOneLineEntry = {
  label: string
  details: string
}

/**
 * A `BulletEntry`.
 */
export type RenderCVBulletEntry = {
  bullet: string
}

/**
 * A `NumberedEntry`.
 */
export type RenderCVNumberedEntry = {
  number: string
}

/**
 * A `ReversedNumberedEntry`.
 */
export type RenderCVReversedNumberedEntry = {
  reversed_number: string
}

/**
 * A `TextEntry`, which is a bare string rather than an object.
 */
export type RenderCVTextEntry = string

/**
 * Any entry that RenderCV may place in a section.
 */
export type RenderCVEntry =
  | RenderCVExperienceEntry
  | RenderCVEducationEntry
  | RenderCVNormalEntry
  | RenderCVPublicationEntry
  | RenderCVOneLineEntry
  | RenderCVBulletEntry
  | RenderCVNumberedEntry
  | RenderCVReversedNumberedEntry
  | RenderCVTextEntry

/**
 * A RenderCV section: an arbitrary title mapping to a list of entries.
 */
export type RenderCVSection = RenderCVEntry[]

/**
 * A social network entry in the RenderCV header.
 */
export type RenderCVSocialNetwork = {
  network: string
  username: string
}

/**
 * A user-defined header connection.
 */
export type RenderCVCustomConnection = {
  fontawesome_icon: string
  placeholder: string
  url?: string | null
}

/**
 * The `cv` block: header fields plus the arbitrary sections map.
 */
export type RenderCVCv = {
  name?: string | null
  headline?: string | null
  location?: string | null
  email?: string | string[] | null
  phone?: string | string[] | null
  website?: string | string[] | null
  photo?: string | null
  social_networks?: RenderCVSocialNetwork[] | null
  custom_connections?: RenderCVCustomConnection[] | null
  sections?: Record<string, RenderCVSection> | null
}

/**
 * The RenderCV `locale` block.
 */
export type RenderCVLocale = {
  language?: string | null
}

/**
 * A complete RenderCV document.
 */
export type RenderCVDocument = {
  cv?: RenderCVCv | null
  design?: Record<string, unknown> | null
  locale?: RenderCVLocale | null
  settings?: Record<string, unknown> | null
}
