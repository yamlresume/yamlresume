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
  COUNTRY_OPTIONS,
  type Country,
  DEGREE_OPTIONS,
  type Degree,
  FLUENCY_OPTIONS,
  type Fluency,
  LANGUAGE_OPTIONS,
  type Language,
  type LocaleLanguage,
  NETWORK_OPTIONS,
  type Network,
} from '@yamlresume/core'

/**
 * Normalize a free-form string for comparison.
 *
 * Lowercases, collapses whitespace and strips the punctuation that tends to
 * differ between spellings of the same degree (`B.Sc.` vs `BSc`).
 *
 * @param value - The raw value.
 * @returns The normalized value.
 */
export function normalizeKey(value: string): string {
  return value
    .toLowerCase()
    .replace(/[.]/g, '')
    .replace(/['’]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * RenderCV accepts any string for `degree`, while YAMLResume restricts it to a
 * fixed vocabulary. This table maps the spellings that actually appear in the
 * wild, including RenderCV's own sample CVs (`PhD`, `BS`).
 */
const DEGREE_ALIASES: Record<string, Degree> = {
  // Doctor
  phd: 'Doctor',
  doctoral: 'Doctor',
  doctorate: 'Doctor',
  doctor: 'Doctor',
  dphil: 'Doctor',
  edd: 'Doctor',
  md: 'Doctor',
  // Master
  ms: 'Master',
  msc: 'Master',
  ma: 'Master',
  mba: 'Master',
  meng: 'Master',
  master: 'Master',
  masters: 'Master',
  'master of science': 'Master',
  'master of arts': 'Master',
  'master of engineering': 'Master',
  'master of business administration': 'Master',
  // Bachelor
  bs: 'Bachelor',
  bsc: 'Bachelor',
  ba: 'Bachelor',
  beng: 'Bachelor',
  bachelor: 'Bachelor',
  bachelors: 'Bachelor',
  'bachelor of science': 'Bachelor',
  'bachelor of arts': 'Bachelor',
  'bachelor of engineering': 'Bachelor',
  undergraduate: 'Bachelor',
  // Associate
  associate: 'Associate',
  'associate degree': 'Associate',
  aa: 'Associate',
  as: 'Associate',
  // Diploma
  diploma: 'Diploma',
  // High school
  hs: 'High School',
  'high school': 'High School',
  // Middle school
  'middle school': 'Middle School',
}

/**
 * Map a RenderCV degree string onto YAMLResume's `Degree` vocabulary.
 *
 * @param value - The free-form degree from RenderCV.
 * @returns The matching `Degree`, or `undefined` when there is no match.
 */
export function mapDegree(value: string): Degree | undefined {
  const key = normalizeKey(value)

  if ((DEGREE_OPTIONS as readonly string[]).includes(value)) {
    return value as Degree
  }

  return DEGREE_ALIASES[key]
}

/**
 * Map a RenderCV social network name onto YAMLResume's `Network` vocabulary.
 *
 * RenderCV supports several networks that YAMLResume does not (ORCID,
 * ResearchGate, Mastodon, ...), so the mapping is intentionally partial.
 */
const NETWORK_ALIASES: Record<string, Network> = {
  linkedin: 'LinkedIn',
  github: 'GitHub',
  gitlab: 'Gitlab',
  instagram: 'Instagram',
  'stack overflow': 'Stack Overflow',
  stackoverflow: 'Stack Overflow',
  youtube: 'YouTube',
  telegram: 'Telegram',
  whatsapp: 'WhatsApp',
  x: 'Twitter',
  twitter: 'Twitter',
  reddit: 'Reddit',
  facebook: 'Facebook',
  wechat: 'WeChat',
  weibo: 'Weibo',
  zhihu: 'Zhihu',
  dribbble: 'Dribbble',
  behance: 'Behance',
  medium: 'Medium',
  pinterest: 'Pinterest',
  twitch: 'Twitch',
  vimeo: 'Vimeo',
  tiktok: 'TikTok',
  snapchat: 'Snapchat',
  discord: 'Discord',
  line: 'Line',
}

/**
 * Map a RenderCV social network name onto YAMLResume's `Network` vocabulary.
 *
 * @param value - The network name from RenderCV.
 * @returns The matching `Network`, or `undefined` when there is no match.
 */
export function mapNetwork(value: string): Network | undefined {
  if ((NETWORK_OPTIONS as readonly string[]).includes(value)) {
    return value as Network
  }

  return NETWORK_ALIASES[normalizeKey(value)]
}

const LANGUAGE_ALIASES: Record<string, Language> = {
  'mandarin chinese': 'Mandarin',
  persian: 'Farsi',
}

export function mapLanguage(value: string): Language | undefined {
  const key = normalizeKey(value)
  const exact = (LANGUAGE_OPTIONS as readonly Language[]).find(
    (language) => normalizeKey(language) === key
  )

  return exact ?? LANGUAGE_ALIASES[key]
}

const FLUENCY_ALIASES: Record<string, Fluency> = {
  basic: 'Elementary Proficiency',
  beginner: 'Elementary Proficiency',
  elementary: 'Elementary Proficiency',
  conversational: 'Limited Working Proficiency',
  intermediate: 'Limited Working Proficiency',
  professional: 'Minimum Professional Proficiency',
  'professional working': 'Minimum Professional Proficiency',
  fluent: 'Full Professional Proficiency',
  'full professional': 'Full Professional Proficiency',
  bilingual: 'Native or Bilingual Proficiency',
  native: 'Native or Bilingual Proficiency',
  'native or bilingual': 'Native or Bilingual Proficiency',
}

export function mapFluency(value: string): Fluency | undefined {
  const key = normalizeKey(value)
  const exact = (FLUENCY_OPTIONS as readonly Fluency[]).find(
    (fluency) => normalizeKey(fluency) === key
  )

  return exact ?? FLUENCY_ALIASES[key]
}

/**
 * Map a RenderCV locale name (`english`, `mandarin_chinese`, ...) onto a
 * YAMLResume locale code (`en`, `zh-hans`, ...).
 */
const LOCALE_ALIASES: Record<string, LocaleLanguage> = {
  english: 'en',
  spanish: 'es',
  french: 'fr',
  italian: 'it',
  german: 'de',
  dutch: 'nl',
  japanese: 'ja',
  indonesian: 'id',
  portuguese: 'pt-br',
  mandarin_chinese: 'zh-hans',
  chinese: 'zh-hans',
  norwegian_bokmål: 'no',
  norwegian_nynorsk: 'no',
  norwegian: 'no',
}

/**
 * Map a RenderCV locale name onto a YAMLResume locale code.
 *
 * @param value - The locale name from RenderCV.
 * @returns The matching `LocaleLanguage`, or `undefined` when there is no match.
 */
export function mapLocale(value: string): LocaleLanguage | undefined {
  return LOCALE_ALIASES[normalizeKey(value)]
}

/** Countries indexed by their normalized name for case-insensitive lookup. */
const COUNTRY_BY_KEY = new Map<string, Country>(
  (COUNTRY_OPTIONS as readonly Country[]).map((country) => [
    normalizeKey(country),
    country,
  ])
)

/**
 * Find the YAMLResume country that matches a free-form string.
 *
 * @param value - A country name or code from RenderCV.
 * @returns The matching country, or `undefined` when there is no match.
 */
export function mapCountry(value: string): Country | undefined {
  return COUNTRY_BY_KEY.get(normalizeKey(value))
}

/**
 * Convert a RenderCV date value into the string YAMLResume expects.
 *
 * RenderCV restricts these fields to `YYYY`, `YYYY-MM`, `YYYY-MM-DD` or the
 * literal `present`. YAMLResume accepts any string `Date.parse` understands, so
 * the value is passed through untouched, with `present` dropped because
 * YAMLResume renders an empty `endDate` as "Present".
 *
 * @param value - The date from RenderCV.
 * @returns The date string, or `undefined` when the field should be omitted.
 */
export function mapDate(
  value: string | number | null | undefined
): string | undefined {
  if (value === null || value === undefined) {
    return undefined
  }

  const text = String(value).trim()

  if (text === '' || normalizeKey(text) === 'present') {
    return undefined
  }

  return text
}

/**
 * Convert a RenderCV `newline`-separated date pair into YAMLResume fields.
 *
 * @param startDate - The RenderCV `start_date`.
 * @param endDate - The RenderCV `end_date`.
 * @returns An object with `startDate` and `endDate` when available.
 */
export function mapDateRange(
  startDate: string | number | null | undefined,
  endDate: string | number | null | undefined
): { startDate?: string; endDate?: string } {
  const result: { startDate?: string; endDate?: string } = {}
  const start = mapDate(startDate)
  const end = mapDate(endDate)

  if (start !== undefined) {
    result.startDate = start
  }

  if (end !== undefined) {
    result.endDate = end
  }

  return result
}

/**
 * Split a free-form RenderCV `location` string into YAMLResume location parts.
 *
 * RenderCV stores the whole location as one string (`San Francisco, CA`), while
 * YAMLResume wants structured fields with `city` as the only required one. The
 * last segment is treated as the country only when it matches YAMLResume's
 * country list; otherwise it becomes the region.
 *
 * @param value - The free-form location string.
 * @returns The structured location, or `undefined` when nothing usable remains.
 */
export function mapLocationString(
  value: string | null | undefined
): { city: string; country?: Country; region?: string } | undefined {
  if (value === null || value === undefined) {
    return undefined
  }

  const parts = value
    .split(',')
    .map((part) => part.trim())
    .filter((part) => part.length > 0)

  if (parts.length === 0) {
    return undefined
  }

  const [first, ...rest] = parts
  const location: { city: string; country?: Country; region?: string } = {
    city: first as string,
  }

  if (rest.length > 0) {
    const last = rest[rest.length - 1] as string
    const country = mapCountry(last)

    if (country !== undefined) {
      location.country = country
      const region = rest.slice(0, -1).join(', ')
      if (region.length > 0) {
        location.region = region
      }
    } else {
      location.region = rest.join(', ')
    }
  }

  return location
}

/**
 * Take the first value of a field that RenderCV allows to be a list.
 *
 * @param value - A single value, a list of values, or nothing.
 * @returns The first non-empty value, or `undefined`.
 */
export function firstValue(
  value: string | string[] | null | undefined
): string | undefined {
  if (value === null || value === undefined) {
    return undefined
  }

  if (Array.isArray(value)) {
    const first = value.find((item) => String(item ?? '').trim().length > 0)
    return first === undefined ? undefined : String(first).trim()
  }

  const text = String(value).trim()
  return text.length > 0 ? text : undefined
}
