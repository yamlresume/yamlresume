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

import { describe, expect, it } from 'vitest'

import {
  firstValue,
  mapCountry,
  mapDate,
  mapDateRange,
  mapDegree,
  mapFluency,
  mapLanguage,
  mapLocale,
  mapLocationString,
  mapNetwork,
  normalizeKey,
} from './mapping'

describe(normalizeKey, () => {
  it('lowercases and collapses whitespace', () => {
    expect(normalizeKey('  Master   of Science ')).toBe('master of science')
  })

  it('strips dots so punctuation variants compare equal', () => {
    expect(normalizeKey('B.Sc.')).toBe('bsc')
    expect(normalizeKey('Ph.D.')).toBe('phd')
  })

  it('strips curly and straight apostrophes', () => {
    expect(normalizeKey("Master's")).toBe('masters')
    expect(normalizeKey('Master’s')).toBe('masters')
  })
})

describe(mapDegree, () => {
  it('passes through every value already in the vocabulary', () => {
    for (const degree of [
      'Middle School',
      'High School',
      'Diploma',
      'Associate',
      'Bachelor',
      'Master',
      'Doctor',
    ]) {
      expect(mapDegree(degree)).toBe(degree)
    }
  })

  it("maps RenderCV's own sample values", () => {
    expect(mapDegree('PhD')).toBe('Doctor')
    expect(mapDegree('BS')).toBe('Bachelor')
  })

  it('maps common abbreviations and long forms', () => {
    expect(mapDegree('MSc')).toBe('Master')
    expect(mapDegree('M.S.')).toBe('Master')
    expect(mapDegree('Bachelor of Science')).toBe('Bachelor')
    expect(mapDegree('EdD')).toBe('Doctor')
    expect(mapDegree('MBA')).toBe('Master')
  })

  it('returns undefined for a degree outside the vocabulary', () => {
    expect(mapDegree('Habilitation')).toBeUndefined()
    expect(mapDegree('')).toBeUndefined()
  })
})

describe(mapNetwork, () => {
  it('passes through values already in the vocabulary', () => {
    expect(mapNetwork('LinkedIn')).toBe('LinkedIn')
    expect(mapNetwork('GitHub')).toBe('GitHub')
  })

  it('maps case-insensitively', () => {
    expect(mapNetwork('linkedin')).toBe('LinkedIn')
    expect(mapNetwork('GITHUB')).toBe('GitHub')
  })

  it('maps X onto Twitter, which is the vocabulary name', () => {
    expect(mapNetwork('X')).toBe('Twitter')
  })

  it('maps RenderCV-only spellings it can express', () => {
    expect(mapNetwork('StackOverflow')).toBe('Stack Overflow')
    expect(mapNetwork('GitLab')).toBe('Gitlab')
  })

  it('returns undefined for networks YAMLResume does not support', () => {
    expect(mapNetwork('ORCID')).toBeUndefined()
    expect(mapNetwork('ResearchGate')).toBeUndefined()
    expect(mapNetwork('Mastodon')).toBeUndefined()
  })
})

describe(mapLocale, () => {
  it('maps RenderCV locale names onto YAMLResume codes', () => {
    expect(mapLocale('english')).toBe('en')
    expect(mapLocale('spanish')).toBe('es')
    expect(mapLocale('french')).toBe('fr')
    expect(mapLocale('german')).toBe('de')
    expect(mapLocale('japanese')).toBe('ja')
    expect(mapLocale('portuguese')).toBe('pt-br')
    expect(mapLocale('mandarin_chinese')).toBe('zh-hans')
  })

  it('maps both Norwegian variants onto the single supported code', () => {
    expect(mapLocale('norwegian_bokmål')).toBe('no')
    expect(mapLocale('norwegian_nynorsk')).toBe('no')
  })

  it('returns undefined for locales YAMLResume does not translate', () => {
    expect(mapLocale('korean')).toBeUndefined()
    expect(mapLocale('arabic')).toBeUndefined()
    expect(mapLocale('catalan')).toBeUndefined()
  })

  it('returns undefined for a name it does not know', () => {
    expect(mapLocale('klingon')).toBeUndefined()
  })
})

describe(mapLanguage, () => {
  it('matches supported languages case-insensitively', () => {
    expect(mapLanguage('English')).toBe('English')
    expect(mapLanguage('korean')).toBe('Korean')
  })

  it('maps common aliases', () => {
    expect(mapLanguage('Mandarin Chinese')).toBe('Mandarin')
    expect(mapLanguage('Persian')).toBe('Farsi')
  })

  it('returns undefined for unsupported languages', () => {
    expect(mapLanguage('Klingon')).toBeUndefined()
  })
})

describe(mapFluency, () => {
  it('matches YAMLResume fluency values case-insensitively', () => {
    expect(mapFluency('full professional proficiency')).toBe(
      'Full Professional Proficiency'
    )
  })

  it('maps common fluency aliases', () => {
    expect(mapFluency('Native')).toBe('Native or Bilingual Proficiency')
    expect(mapFluency('Fluent')).toBe('Full Professional Proficiency')
    expect(mapFluency('Professional')).toBe('Minimum Professional Proficiency')
    expect(mapFluency('Conversational')).toBe('Limited Working Proficiency')
    expect(mapFluency('Basic')).toBe('Elementary Proficiency')
  })

  it('returns undefined for unknown fluency', () => {
    expect(mapFluency('Excellent')).toBeUndefined()
  })
})

describe(mapCountry, () => {
  it('matches a country name case-insensitively', () => {
    expect(mapCountry('united states')).toBe('United States')
    expect(mapCountry('CHINA')).toBe('China')
  })

  it('handles names with internal punctuation', () => {
    expect(mapCountry('bonaire, sint eustatius and saba')).toBe(
      'Bonaire, Sint Eustatius and Saba'
    )
  })

  it('returns undefined for a non-country', () => {
    expect(mapCountry('CA')).toBeUndefined()
    expect(mapCountry('Atlantis')).toBeUndefined()
  })
})

describe(mapDate, () => {
  it('passes dates through unchanged', () => {
    expect(mapDate('2020')).toBe('2020')
    expect(mapDate('2020-09')).toBe('2020-09')
    expect(mapDate('2020-09-24')).toBe('2020-09-24')
    expect(mapDate('Fall 2023')).toBe('Fall 2023')
  })

  it('accepts numeric years', () => {
    expect(mapDate(2020)).toBe('2020')
  })

  it('drops present because an empty endDate already means present', () => {
    expect(mapDate('present')).toBeUndefined()
    expect(mapDate('Present')).toBeUndefined()
  })

  it('drops empty and missing values', () => {
    expect(mapDate('')).toBeUndefined()
    expect(mapDate('   ')).toBeUndefined()
    expect(mapDate(null)).toBeUndefined()
    expect(mapDate(undefined)).toBeUndefined()
  })
})

describe(mapDateRange, () => {
  it('keeps both ends of a normal range', () => {
    expect(mapDateRange('2020-09', '2023-05')).toEqual({
      startDate: '2020-09',
      endDate: '2023-05',
    })
  })

  it('omits an open end, which YAMLResume renders as Present', () => {
    expect(mapDateRange('2020-09', 'present')).toEqual({ startDate: '2020-09' })
  })

  it('omits whichever side is missing', () => {
    expect(mapDateRange(undefined, '2023-05')).toEqual({ endDate: '2023-05' })
    expect(mapDateRange('2020-09', null)).toEqual({ startDate: '2020-09' })
  })

  it('returns an empty object when both sides are empty', () => {
    expect(mapDateRange(undefined, undefined)).toEqual({})
  })
})

describe(mapLocationString, () => {
  it('recognises a country that is in the vocabulary', () => {
    expect(mapLocationString('Istanbul, Türkiye')).toEqual({
      city: 'Istanbul',
      country: 'Türkiye',
    })
  })

  it('keeps a country when the trailing segment is in the vocabulary', () => {
    expect(mapLocationString('Boston, MA, United States')).toEqual({
      city: 'Boston',
      region: 'MA',
      country: 'United States',
    })
  })

  it('treats an unknown trailing segment as a region', () => {
    expect(mapLocationString('San Francisco, CA')).toEqual({
      city: 'San Francisco',
      region: 'CA',
    })
  })

  it('handles a bare city', () => {
    expect(mapLocationString('Remote')).toEqual({ city: 'Remote' })
  })

  it('returns undefined for empty input', () => {
    expect(mapLocationString('')).toBeUndefined()
    expect(mapLocationString('   ')).toBeUndefined()
    expect(mapLocationString(null)).toBeUndefined()
    expect(mapLocationString(undefined)).toBeUndefined()
  })

  it('collapses extra separators', () => {
    expect(mapLocationString(' Austin , TX ')).toEqual({
      city: 'Austin',
      region: 'TX',
    })
  })
})

describe(firstValue, () => {
  it('returns a scalar as-is', () => {
    expect(firstValue('hi@example.com')).toBe('hi@example.com')
  })

  it('returns the first entry of a list', () => {
    expect(firstValue(['a@example.com', 'b@example.com'])).toBe('a@example.com')
  })

  it('skips empty entries in a list', () => {
    expect(firstValue(['', 'b@example.com'])).toBe('b@example.com')
  })

  it('treats null list entries as empty', () => {
    expect(firstValue([null as never, 'b@example.com'])).toBe('b@example.com')
  })

  it('returns undefined for empty input', () => {
    expect(firstValue(null)).toBeUndefined()
    expect(firstValue(undefined)).toBeUndefined()
    expect(firstValue([])).toBeUndefined()
    expect(firstValue('')).toBeUndefined()
    expect(firstValue('   ')).toBeUndefined()
  })
})
