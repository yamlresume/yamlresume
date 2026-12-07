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
  getOptionTranslation,
  LOCALE_LANGUAGE_OPTIONS,
  ResumeSchema,
} from '@yamlresume/core'
import { describe, expect, it } from 'vitest'
import yaml from 'yaml'

import {
  type ConversionFailureReason,
  convertBulletToAward,
  convertEducation,
  convertExperience,
  convertHeader,
  convertNormalEntry,
  convertOneLineEntry,
  convertPublication,
  convertRenderCVDocument,
  convertSections,
  describeFailure,
  detectEntryType,
  mapSectionTitle,
  mergeSummaryAndHighlights,
  readStringEntry,
  SUMMARY_MIN_LENGTH,
  UnsupportedLocaleError,
} from './converter'
import type {
  ConversionIssue,
  RenderCVEducationEntry,
  RenderCVExperienceEntry,
  RenderCVNormalEntry,
  RenderCVOneLineEntry,
  RenderCVPublicationEntry,
} from './index'

/** Read a fixture from the package's own `src/fixtures` directory. */
function readFixture(name: string): string {
  return fs.readFileSync(path.join(__dirname, 'fixtures', name), 'utf8')
}

/** Collect issues into a mutable array so callers can inspect them. */
function issueCollector(): ConversionIssue[] {
  return []
}

describe(mergeSummaryAndHighlights, () => {
  it('returns the summary when there are no highlights', () => {
    expect(mergeSummaryAndHighlights('A summary.', null)).toBe('A summary.')
  })

  it('returns a bullet list when there is no summary', () => {
    expect(
      mergeSummaryAndHighlights(null, ['First point', 'Second point'])
    ).toBe('- First point\n- Second point')
  })

  it('joins summary and highlights with a blank line', () => {
    expect(mergeSummaryAndHighlights('Lead in.', ['One', 'Two'])).toBe(
      'Lead in.\n\n- One\n- Two'
    )
  })

  it('drops null, empty and whitespace-only highlights', () => {
    expect(mergeSummaryAndHighlights(null, ['Keep', null, '', '   '])).toBe(
      '- Keep'
    )
  })

  it('returns an empty string when both sides are empty', () => {
    expect(mergeSummaryAndHighlights(null, null)).toBe('')
    expect(mergeSummaryAndHighlights(undefined, [])).toBe('')
    expect(mergeSummaryAndHighlights('   ', ['  '])).toBe('')
  })
})

describe(detectEntryType, () => {
  it('detects each RenderCV entry shape', () => {
    expect(detectEntryType('plain text')).toBe('TextEntry')
    expect(detectEntryType({ company: 'X', position: 'Y' })).toBe(
      'ExperienceEntry'
    )
    expect(detectEntryType({ institution: 'U', area: 'A' })).toBe(
      'EducationEntry'
    )
    expect(detectEntryType({ title: 'T', authors: [] })).toBe(
      'PublicationEntry'
    )
    expect(detectEntryType({ label: 'L', details: 'D' })).toBe('OneLineEntry')
    expect(detectEntryType({ bullet: 'B' })).toBe('BulletEntry')
    expect(detectEntryType({ number: 'N' })).toBe('NumberedEntry')
    expect(detectEntryType({ reversed_number: 'R' })).toBe(
      'ReversedNumberedEntry'
    )
  })

  it('falls back to NormalEntry for a bare name', () => {
    expect(detectEntryType({ name: 'Some Project' })).toBe('NormalEntry')
  })
})

describe(readStringEntry, () => {
  it('reads each single-string entry shape', () => {
    expect(readStringEntry(' text ')).toBe('text')
    expect(readStringEntry({ bullet: ' bullet ' })).toBe('bullet')
    expect(readStringEntry({ number: ' 7 ' })).toBe('7')
    expect(readStringEntry({ reversed_number: ' 3 ' })).toBe('3')
  })

  it('returns an empty string for entries with no text', () => {
    expect(readStringEntry({ name: 'Project' })).toBe('')
  })
})

describe(mapSectionTitle, () => {
  it('maps the section names used by RenderCV samples', () => {
    expect(mapSectionTitle('education')).toBe('education')
    expect(mapSectionTitle('experience')).toBe('work')
    expect(mapSectionTitle('projects')).toBe('projects')
    expect(mapSectionTitle('publications')).toBe('publications')
    expect(mapSectionTitle('skills')).toBe('skills')
    expect(mapSectionTitle('selected_honors')).toBe('awards')
  })

  it('ignores case and surrounding whitespace', () => {
    expect(mapSectionTitle('  Education  ')).toBe('education')
    expect(mapSectionTitle('EXPERIENCE')).toBe('work')
  })

  it('normalizes underscores and dashes to spaces', () => {
    expect(mapSectionTitle('invited-talks')).toBeUndefined()
    expect(mapSectionTitle('education_and_training')).toBe('education')
    expect(mapSectionTitle('work_experience')).toBe('work')
  })

  it('maps canonical section titles from every YAMLResume locale', () => {
    const sectionIds = [
      'education',
      'work',
      'projects',
      'publications',
      'skills',
      'languages',
      'interests',
      'awards',
      'certificates',
      'volunteer',
      'references',
    ] as const

    for (const locale of LOCALE_LANGUAGE_OPTIONS) {
      for (const sectionId of sectionIds) {
        const title = getOptionTranslation(locale, 'sections', sectionId)
        expect(mapSectionTitle(title)).toBe(sectionId)
      }
    }
  })

  it('normalizes full-width Unicode characters', () => {
    expect(mapSectionTitle('Ｅｄｕｃａｔｉｏｎ')).toBe('education')
  })

  it('returns undefined for an arbitrary title', () => {
    expect(mapSectionTitle('Things I Did')).toBeUndefined()
    expect(mapSectionTitle('patents')).toBeUndefined()
    expect(mapSectionTitle('Welcome to RenderCV')).toBeUndefined()
  })
})

describe(convertExperience, () => {
  it('converts a dated experience entry', () => {
    const entry: RenderCVExperienceEntry = {
      company: 'Nexus AI',
      position: 'CTO',
      start_date: '2023-06',
      end_date: 'present',
      highlights: ['Built things'],
    }

    expect(convertExperience(entry)).toEqual({
      value: {
        name: 'Nexus AI',
        position: 'CTO',
        startDate: '2023-06',
        summary: '- Built things',
      },
    })
  })

  it('uses a single date as the start date', () => {
    expect(
      convertExperience({
        company: 'X',
        position: 'Y',
        date: '2021',
      })
    ).toEqual({ value: { name: 'X', position: 'Y', startDate: '2021' } })
  })

  it('reports the missing field rather than a bare failure', () => {
    expect(
      convertExperience({
        company: '',
        position: 'Y',
      } as RenderCVExperienceEntry)
    ).toEqual({ error: { reason: 'missing-company', detail: undefined } })
    expect(
      convertExperience({
        company: 'X',
        position: ' ',
      } as RenderCVExperienceEntry)
    ).toEqual({ error: { reason: 'missing-position', detail: undefined } })
  })
})

describe(convertEducation, () => {
  it('converts a degree that is in the vocabulary', () => {
    const entry: RenderCVEducationEntry = {
      institution: 'Princeton University',
      area: 'Computer Science',
      degree: 'PhD',
      start_date: '2018-09',
      end_date: '2023-05',
    }

    expect(convertEducation(entry)).toEqual({
      value: {
        institution: 'Princeton University',
        area: 'Computer Science',
        degree: 'Doctor',
        startDate: '2018-09',
        endDate: '2023-05',
      },
    })
  })

  it('reports an unmappable degree with the offending value', () => {
    expect(
      convertEducation({
        institution: 'Somewhere',
        area: 'CS',
        degree: 'Habilitation',
      })
    ).toEqual({
      error: { reason: 'unmappable-degree', detail: 'Habilitation' },
    })
  })

  it('reports a missing institution separately from a bad degree', () => {
    expect(
      convertEducation({ area: 'CS', degree: 'BS' } as RenderCVEducationEntry)
    ).toEqual({ error: { reason: 'missing-institution', detail: undefined } })
  })

  it('reports a missing area separately from a bad degree', () => {
    // The degree maps fine here, so blaming the degree would be wrong.
    expect(
      convertEducation({
        institution: 'Somewhere',
        degree: 'BS',
      } as RenderCVEducationEntry)
    ).toEqual({ error: { reason: 'missing-area', detail: undefined } })
  })

  it('reports an absent degree as unmappable', () => {
    expect(convertEducation({ institution: 'Somewhere', area: 'CS' })).toEqual({
      error: { reason: 'unmappable-degree', detail: '(empty)' },
    })
  })
})

describe(convertPublication, () => {
  it('uses the journal as the publisher', () => {
    const entry: RenderCVPublicationEntry = {
      title: 'A Paper',
      authors: ['A', 'B'],
      journal: 'NeurIPS 2023',
      date: '2023-07',
    }

    expect(convertPublication(entry)).toEqual({
      value: {
        name: 'A Paper',
        publisher: 'NeurIPS 2023',
        releaseDate: '2023-07',
      },
    })
  })

  it('falls back to the author list when there is no journal', () => {
    expect(
      convertPublication({ title: 'P', authors: ['Ann', 'Bob'] })
    ).toMatchObject({ value: { publisher: 'Ann, Bob' } })
  })

  it('falls back to Unknown when there is neither journal nor authors', () => {
    expect(convertPublication({ title: 'P', authors: [] })).toMatchObject({
      value: { publisher: 'Unknown' },
    })
  })

  it('prefers an explicit url over the generated DOI link', () => {
    expect(
      convertPublication({
        title: 'P',
        authors: ['A'],
        doi: '10.1/x',
        url: 'https://example.com/p',
      })
    ).toMatchObject({ value: { url: 'https://example.com/p' } })
  })

  it('builds a DOI link when only a DOI is given', () => {
    expect(
      convertPublication({ title: 'P', authors: ['A'], doi: '10.1/x' })
    ).toMatchObject({ value: { url: 'https://doi.org/10.1/x' } })
  })

  it('reports a missing title', () => {
    expect(convertPublication({ title: '  ', authors: [] })).toEqual({
      error: { reason: 'missing-title', detail: undefined },
    })
  })
})

describe(convertNormalEntry, () => {
  it('splits a Markdown link out of the name', () => {
    const entry: RenderCVNormalEntry = {
      name: '[FlashInfer](https://github.com/flashinfer)',
      start_date: '2023-01',
      summary: 'An inference library.',
    }

    expect(convertNormalEntry(entry)).toEqual({
      value: {
        name: 'FlashInfer',
        startDate: '2023-01',
        summary: 'An inference library.',
        url: 'https://github.com/flashinfer',
      },
    })
  })

  it('uses a single date as the start date', () => {
    expect(
      convertNormalEntry({ name: 'NeuralPrune', date: '2021' })
    ).toMatchObject({ value: { startDate: '2021' } })
  })

  it('merges highlights into the summary', () => {
    expect(
      convertNormalEntry({
        name: 'P',
        start_date: '2020',
        summary: 'Base.',
        highlights: ['One'],
      })
    ).toMatchObject({ value: { summary: 'Base.\n\n- One' } })
  })

  it('reports a missing start date', () => {
    expect(convertNormalEntry({ name: 'P' })).toEqual({
      error: { reason: 'missing-start-date', detail: undefined },
    })
  })

  it('reports an empty name before anything else', () => {
    expect(convertNormalEntry({ name: ' ', start_date: '2020' })).toEqual({
      error: { reason: 'missing-name', detail: undefined },
    })
  })
})

describe(convertOneLineEntry, () => {
  it('turns a one-line entry into a skill with split keywords', () => {
    const entry: RenderCVOneLineEntry = {
      label: 'Languages',
      details: 'Python, C++, CUDA',
    }

    expect(convertOneLineEntry(entry)).toEqual({
      value: {
        name: 'Languages',
        level: 'Intermediate',
        keywords: ['Python', 'C++', 'CUDA'],
      },
    })
  })

  it('omits keywords when details are empty', () => {
    expect(convertOneLineEntry({ label: 'Research', details: '  ' })).toEqual({
      value: {
        name: 'Research',
        level: 'Intermediate',
      },
    })
  })

  it('reports an empty label instead of dropping silently', () => {
    expect(convertOneLineEntry({ label: '', details: 'X' })).toEqual({
      error: { reason: 'missing-label', detail: undefined },
    })
  })
})

describe(convertBulletToAward, () => {
  it('lifts a trailing year out of the title', () => {
    expect(
      convertBulletToAward('Fulbright Scholarship for Graduate Studies (2018)')
    ).toEqual({
      value: {
        title: 'Fulbright Scholarship for Graduate Studies',
        awarder: 'Unknown',
        date: '2018',
      },
    })
  })

  it('keeps a year range in the title because it is not a parseable date', () => {
    expect(convertBulletToAward('Google PhD Fellowship (2020 – 2023)')).toEqual(
      {
        value: {
          title: 'Google PhD Fellowship (2020 – 2023)',
          awarder: 'Unknown',
        },
      }
    )
  })

  it('keeps the whole text when there is no trailing parenthetical', () => {
    expect(convertBulletToAward('Best Supporting Engineer')).toEqual({
      value: {
        title: 'Best Supporting Engineer',
        awarder: 'Unknown',
      },
    })
  })

  it('reports text that is too short', () => {
    expect(convertBulletToAward('A')).toEqual({
      error: { reason: 'text-too-short', detail: undefined },
    })
    expect(convertBulletToAward('   ')).toEqual({
      error: { reason: 'text-too-short', detail: undefined },
    })
  })
})

describe(convertHeader, () => {
  it('converts the header fields YAMLResume models', () => {
    const content = convertHeader(
      {
        name: 'John Doe',
        headline: 'Engineer',
        email: 'john@example.com',
        phone: '+1-234-567-8900',
        website: 'https://johndoe.com',
        location: 'Boston, MA, United States',
        social_networks: [
          { network: 'LinkedIn', username: 'johndoe' },
          { network: 'GitHub', username: 'johndoe' },
        ],
      },
      issueCollector()
    )

    expect(content.basics).toEqual({
      name: 'John Doe',
      headline: 'Engineer',
      email: 'john@example.com',
      phone: '+1-234-567-8900',
      url: 'https://johndoe.com',
    })
    expect(content.location).toEqual({
      city: 'Boston',
      region: 'MA',
      country: 'United States',
    })
    expect(content.profiles).toEqual([
      { network: 'LinkedIn', username: 'johndoe' },
      { network: 'GitHub', username: 'johndoe' },
    ])
  })

  it('keeps the first list value and reports the discarded values', () => {
    const issues = issueCollector()
    const content = convertHeader(
      {
        name: 'John',
        email: [null as never, 'a@example.com', 'b@example.com'],
        phone: ['+1-111', '+1-222'],
        website: ['https://example.com', 'https://example.org'],
      },
      issues
    )

    expect(content.basics).toMatchObject({
      email: 'a@example.com',
      phone: '+1-111',
      url: 'https://example.com',
    })
    expect(issues.map((issue) => issue.path)).toEqual([
      'cv.email',
      'cv.phone',
      'cv.website',
    ])
  })

  it('does not report a single-value list as lossy', () => {
    const issues = issueCollector()

    convertHeader({ name: 'John', email: ['a@example.com'] }, issues)

    expect(issues).toEqual([])
  })

  it('omits basics when there is no name', () => {
    expect(
      convertHeader({ headline: 'Engineer' }, issueCollector()).basics
    ).toBeUndefined()
  })

  it('reports an unsupported social network', () => {
    const issues = issueCollector()

    const content = convertHeader(
      {
        name: 'John',
        social_networks: [
          { network: 'ORCID', username: '0000-0002' },
          { network: 'GitHub', username: 'john' },
        ],
      },
      issues
    )

    expect(content.profiles).toEqual([{ network: 'GitHub', username: 'john' }])
    expect(issues).toHaveLength(1)
    expect(issues[0]).toMatchObject({
      kind: 'value-unmapped',
      path: 'cv.social_networks[0]',
    })
  })

  it('maps the photo to basics.image', () => {
    const issues = issueCollector()

    const content = convertHeader({ name: 'John', photo: ' me.jpg ' }, issues)

    expect(content.basics?.image).toBe('me.jpg')
    expect(issues).toEqual([])
  })

  it('omits an empty photo', () => {
    const issues = issueCollector()

    const content = convertHeader({ name: 'John', photo: null }, issues)

    expect(content.basics).not.toHaveProperty('image')
  })

  it('reports dropped custom connections', () => {
    const issues = issueCollector()

    convertHeader(
      {
        name: 'John',
        custom_connections: [
          { fontawesome_icon: 'calendar', placeholder: 'Book a call' },
        ],
      },
      issues
    )

    expect(issues).toContainEqual(
      expect.objectContaining({
        kind: 'field-dropped',
        path: 'cv.custom_connections[0]',
      })
    )
  })
})

describe(convertSections, () => {
  it('maps a known section onto its YAMLResume key', () => {
    const content = convertSections(
      {
        education: [
          {
            institution: 'USC',
            area: 'CS',
            degree: 'BS',
            start_date: '2016-09',
          },
        ],
      },
      issueCollector()
    )

    expect(content.education).toHaveLength(1)
  })

  it('renames experience to work', () => {
    const content = convertSections(
      {
        experience: [
          {
            company: 'X',
            position: 'Y',
            start_date: '2020',
            highlights: ['Did things that matter'],
          },
        ],
      },
      issueCollector()
    )

    expect(content.work).toHaveLength(1)
    expect(content).not.toHaveProperty('experience')
  })

  it('appends when two titles map onto the same key', () => {
    const content = convertSections(
      {
        experience: [
          {
            company: 'A',
            position: 'P',
            start_date: '2020',
            highlights: ['x'],
          },
        ],
        work: [
          {
            company: 'B',
            position: 'Q',
            start_date: '2021',
            highlights: ['y'],
          },
        ],
      },
      issueCollector()
    )

    expect(content.work).toHaveLength(2)
  })

  it('reports and skips an arbitrary section title', () => {
    const issues = issueCollector()

    const content = convertSections({ patents: [{ number: 'US123' }] }, issues)

    expect(content).toEqual({})
    expect(issues[0]).toMatchObject({
      kind: 'section-dropped',
      path: 'cv.sections.patents',
    })
    expect(issues[0]?.message).toContain('1 entry')
  })

  it('pluralizes the dropped-entry count', () => {
    const issues = issueCollector()

    convertSections({ patents: [{ number: 'a' }, { number: 'b' }] }, issues)

    expect(issues[0]?.message).toContain('2 entries')
  })

  it('ignores empty sections', () => {
    const content = convertSections({ education: [] }, issueCollector())

    expect(content).toEqual({})
  })

  it('returns an empty object when sections are absent', () => {
    expect(convertSections(null, issueCollector())).toEqual({})
    expect(convertSections(undefined, issueCollector())).toEqual({})
    expect(convertSections({}, issueCollector())).toEqual({})
  })

  it('converts selects honors bullets into awards', () => {
    const issues = issueCollector()

    const content = convertSections(
      { selected_honors: [{ bullet: 'Forbes 30 Under 30 (2024)' }] },
      issues
    )

    expect(content.awards).toEqual([
      { title: 'Forbes 30 Under 30', awarder: 'Unknown', date: '2024' },
    ])
    expect(issues[0]).toMatchObject({ kind: 'entry-needs-attention' })
  })

  it('drops a work entry that has no summary and flags it', () => {
    const issues = issueCollector()

    const content = convertSections(
      {
        experience: [{ company: 'X', position: 'Y', start_date: '2020' }],
      },
      issues
    )

    expect(content.work).toHaveLength(1)
    expect(issues).toContainEqual(
      expect.objectContaining({ kind: 'entry-needs-attention' })
    )
    expect(issues[0]?.message).toContain(String(SUMMARY_MIN_LENGTH))
  })

  it('reports an entry that does not fit the target section', () => {
    const issues = issueCollector()

    convertSections({ skills: [{ company: 'X', position: 'Y' }] }, issues)

    expect(issues).toContainEqual(
      expect.objectContaining({ kind: 'entry-skipped' })
    )
  })

  it('reports a publication that has no title', () => {
    const issues = issueCollector()

    const content = convertSections(
      { publications: [{ title: '  ', authors: ['A'] }] },
      issues
    )

    expect(content.publications).toBeUndefined()
    expect(issues).toContainEqual(
      expect.objectContaining({
        kind: 'entry-skipped',
        message: expect.stringContaining('`title` is required'),
      })
    )
  })

  it('reports an education entry whose degree cannot be mapped', () => {
    const issues = issueCollector()

    convertSections(
      {
        education: [
          { institution: 'Somewhere', area: 'CS', degree: 'Habilitation' },
        ],
      },
      issues
    )

    expect(issues).toContainEqual(
      expect.objectContaining({
        kind: 'entry-skipped',
        message: expect.stringContaining('Habilitation'),
      })
    )
  })

  it('reports a project with no start date or single date', () => {
    const issues = issueCollector()

    const content = convertSections(
      { projects: [{ name: 'Some Project' }] },
      issues
    )

    expect(content.projects).toBeUndefined()
    expect(issues).toContainEqual(
      expect.objectContaining({
        kind: 'entry-skipped',
        message: expect.stringContaining('startDate'),
      })
    )
  })

  it('reports a work entry missing company or position', () => {
    const issues = issueCollector()

    convertSections({ experience: [{ company: 'X' }] }, issues)

    expect(issues).toContainEqual(
      expect.objectContaining({ kind: 'entry-skipped' })
    )
  })

  it('converts the remaining supported section types', () => {
    const issues = issueCollector()
    const content = convertSections(
      {
        languages: [{ label: 'English', details: 'Native' }],
        interests: [
          { label: 'Hobbies', details: 'Hiking, Photography' },
          { label: 'Reading', details: '' },
        ],
        certificates: [
          {
            name: '[AWS Solutions Architect](https://example.com/cert)',
            date: '2024',
          },
          { name: 'Kubernetes Administrator' },
        ],
        volunteer: [
          {
            company: 'Red Cross',
            position: 'Tutor',
            start_date: '2020',
            highlights: ['Helped students learn mathematics'],
          },
        ],
        references: [
          {
            label: 'Jane Smith',
            details: 'Former manager at Acme Corporation',
          },
        ],
      },
      issues
    )

    expect(content.languages).toEqual([
      { language: 'English', fluency: 'Native or Bilingual Proficiency' },
    ])
    expect(content.interests).toEqual([
      { name: 'Hobbies', keywords: ['Hiking', 'Photography'] },
      { name: 'Reading' },
    ])
    expect(content.certificates).toEqual([
      {
        name: 'AWS Solutions Architect',
        issuer: 'Unknown',
        date: '2024',
        url: 'https://example.com/cert',
      },
      { name: 'Kubernetes Administrator', issuer: 'Unknown' },
    ])
    expect(content.volunteer).toEqual([
      {
        organization: 'Red Cross',
        position: 'Tutor',
        startDate: '2020',
        summary: '- Helped students learn mathematics',
      },
    ])
    expect(content.references).toEqual([
      { name: 'Jane Smith', summary: 'Former manager at Acme Corporation' },
    ])
    expect(
      issues.filter((issue) => issue.kind === 'entry-needs-attention')
    ).toHaveLength(2)
  })

  it('reports entries in the remaining sections that cannot convert', () => {
    const issues = issueCollector()
    const content = convertSections(
      {
        languages: [
          { label: 'Klingon', details: 'Native' },
          { label: 'English', details: 'Excellent' },
        ],
        interests: [{ label: '', details: 'Hiking' }],
        certificates: [{ name: '' }],
        volunteer: [{ company: '', position: 'Tutor' }],
        references: [{ label: '', details: 'Former manager' }],
      },
      issues
    )

    expect(content).toEqual({})
    expect(issues.map((issue) => issue.message)).toEqual([
      expect.stringContaining('language "Klingon"'),
      expect.stringContaining('fluency "Excellent"'),
      expect.stringContaining('`label` is required'),
      expect.stringContaining('`name` is required'),
      expect.stringContaining('`company` is required'),
      expect.stringContaining('`label` is required'),
    ])
  })

  it('reports an entry location dropped during conversion', () => {
    const issues = issueCollector()

    convertSections(
      {
        experience: [
          {
            company: 'Acme',
            position: 'Engineer',
            start_date: '2020',
            location: 'Paris, France',
            highlights: ['Built a sufficiently detailed summary'],
          },
        ],
      },
      issues
    )

    expect(issues).toContainEqual(
      expect.objectContaining({
        kind: 'field-dropped',
        path: 'cv.sections.experience[0].location',
        message: expect.stringContaining('Paris, France'),
      })
    )
  })

  it('reports skill levels and publication fallbacks that need review', () => {
    const issues = issueCollector()

    convertSections(
      {
        skills: [{ label: 'Programming', details: 'Python' }],
        publications: [
          { title: 'Paper A', authors: ['Alice'], journal: 'Journal' },
          { title: 'Paper B', authors: ['Bob'] },
          { title: 'Paper C', authors: [] },
        ],
      },
      issues
    )

    expect(issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: 'entry-needs-attention',
          path: 'cv.sections.skills[0]',
          message: expect.stringContaining('level: Intermediate'),
        }),
        expect.objectContaining({
          kind: 'field-dropped',
          path: 'cv.sections.publications[0].authors',
        }),
        expect.objectContaining({
          kind: 'entry-needs-attention',
          path: 'cv.sections.publications[1].authors',
        }),
        expect.objectContaining({
          kind: 'entry-needs-attention',
          path: 'cv.sections.publications[2]',
          message: expect.stringContaining('publisher: Unknown'),
        }),
      ])
    )
  })

  it('handles nullish and empty fields in the new converters', () => {
    const issues = issueCollector()
    const content = convertSections(
      {
        certificates: [{ name: null as never }],
        interests: [{ label: null as never, details: null as never }],
        languages: [
          { label: null as never, details: null as never },
          { label: 'English', details: '' },
        ],
        publications: [
          { title: 'Paper A', authors: null as never },
          { title: 'Paper B', authors: [''], journal: 'Journal' },
        ],
        references: [
          { label: null as never, details: null as never },
          { label: 'Jane Smith', details: null as never },
        ],
        volunteer: [{ company: 'Red Cross', position: 'Tutor' }],
      },
      issues
    )

    expect(content.certificates).toBeUndefined()
    expect(content.languages).toBeUndefined()
    expect(content.publications).toHaveLength(2)
    expect(content.references).toEqual([{ name: 'Jane Smith', summary: '' }])
    expect(content.volunteer).toEqual([
      { organization: 'Red Cross', position: 'Tutor' },
    ])
    expect(issues).toContainEqual(
      expect.objectContaining({
        kind: 'entry-needs-attention',
        path: 'cv.sections.volunteer[0]',
      })
    )
  })

  it('reports a social network with an empty username', () => {
    const issues = issueCollector()
    const content = convertHeader(
      {
        name: 'John',
        social_networks: [{ network: 'GitHub', username: '   ' }],
      },
      issues
    )

    expect(content.profiles).toBeUndefined()
    expect(issues).toContainEqual(
      expect.objectContaining({
        kind: 'field-dropped',
        path: 'cv.social_networks[0].username',
      })
    )
  })

  it('reports a social network entry with no network name', () => {
    const issues = issueCollector()

    const content = convertHeader(
      {
        name: 'John',
        social_networks: [{ username: 'john' } as never],
      },
      issues
    )

    expect(content.profiles).toBeUndefined()
    expect(issues[0]?.message).toContain('""')
  })

  it('reports a custom connection with no placeholder', () => {
    const issues = issueCollector()

    convertHeader(
      {
        name: 'John',
        custom_connections: [{ fontawesome_icon: 'calendar' } as never],
      },
      issues
    )

    expect(issues).toContainEqual(
      expect.objectContaining({ kind: 'field-dropped' })
    )
    expect(issues[0]?.message).toContain('""')
  })
})

describe(convertRenderCVDocument, () => {
  it('always emits an education array, which YAMLResume requires', () => {
    const { resume } = convertRenderCVDocument({ cv: { name: 'John Doe' } })

    expect(resume.content.education).toEqual([])
  })

  it('maps the locale name onto a locale code', () => {
    const { resume } = convertRenderCVDocument({
      cv: { name: 'John Doe' },
      locale: { language: 'german' },
    })

    expect(resume.locale).toEqual({ language: 'de' })
  })

  it('stops for unsupported and unknown locales', () => {
    for (const locale of ['klingon', 'korean', 'catalan']) {
      expect(() =>
        convertRenderCVDocument({
          cv: { name: 'John Doe' },
          locale: { language: locale },
        })
      ).toThrowError(UnsupportedLocaleError)
      expect(() =>
        convertRenderCVDocument({
          cv: { name: 'John Doe' },
          locale: { language: locale },
        })
      ).toThrow(`Locale "${locale}" is not supported by YAMLResume`)
    }
  })

  it('reports the design and settings blocks as dropped', () => {
    const { issues } = convertRenderCVDocument({
      cv: { name: 'John Doe' },
      design: { theme: 'classic' },
      settings: { current_date: 'today' },
    })

    expect(issues.map((issue) => issue.path)).toEqual(
      expect.arrayContaining(['design', 'settings'])
    )
  })

  it('does not report design or settings when they are absent', () => {
    const { issues } = convertRenderCVDocument({ cv: { name: 'John Doe' } })

    expect(issues).toEqual([])
  })

  it('tolerates a document with no cv block', () => {
    const { resume } = convertRenderCVDocument({})

    expect(resume.content.education).toEqual([])
  })
})

describe('missing optional fields', () => {
  it('reads each string entry whose field is null', () => {
    expect(readStringEntry({ bullet: null } as never)).toBe('')
    expect(readStringEntry({ number: null } as never)).toBe('')
    expect(readStringEntry({ reversed_number: null } as never)).toBe('')
  })

  it('handles an experience entry with null company or position', () => {
    expect(
      convertExperience({ company: null, position: 'Eng' } as never)
    ).toMatchObject({ error: { reason: 'missing-company' } })
    expect(
      convertExperience({ company: 'Acme', position: null } as never)
    ).toMatchObject({ error: { reason: 'missing-position' } })
  })

  it('handles an education entry with null fields', () => {
    expect(
      convertEducation({ institution: null, area: 'CS', degree: 'BS' } as never)
    ).toMatchObject({ error: { reason: 'missing-institution' } })
    expect(
      convertEducation({
        institution: 'MIT',
        area: null,
        degree: 'BS',
      } as never)
    ).toMatchObject({ error: { reason: 'missing-area' } })
    expect(
      convertEducation({
        institution: 'MIT',
        area: 'CS',
        degree: null,
      } as never)
    ).toMatchObject({
      error: { reason: 'unmappable-degree', detail: '(empty)' },
    })
  })

  it('handles a publication with null title and authors', () => {
    expect(
      convertPublication({ title: null, authors: ['A'] } as never)
    ).toMatchObject({ error: { reason: 'missing-title' } })
    expect(
      convertPublication({ title: 'P', authors: null } as never)
    ).toMatchObject({ value: { publisher: 'Unknown' } })
  })

  it('handles a normal entry with a null name', () => {
    expect(
      convertNormalEntry({ name: null, date: '2020' } as never)
    ).toMatchObject({ error: { reason: 'missing-name' } })
  })

  it('handles a one-line entry with null details', () => {
    expect(convertOneLineEntry({ label: 'L', details: null } as never)).toEqual(
      {
        value: {
          name: 'L',
          level: 'Intermediate',
        },
      }
    )
  })

  it('reports an education degree that is present but unmappable', () => {
    const issues = issueCollector()

    convertSections(
      {
        education: [{ institution: 'X', area: 'CS', degree: 'Licentiate' }],
      },
      issues
    )

    expect(issues[0]?.message).toContain('Licentiate')
  })

  it('reports an unmappable entry with no readable text', () => {
    const issues = issueCollector()

    // A NormalEntry in a section that has no structured mapping.
    convertSections({ skills: [{ name: 'Python' }] }, issues)

    expect(issues[0]?.message).not.toContain('The original text')
  })

  it('drops an award bullet that is too short to build one from', () => {
    const issues = issueCollector()

    const content = convertSections({ honors: [{ bullet: 'A' }] }, issues)

    expect(content.awards).toBeUndefined()
    expect(issues).toHaveLength(1)
  })

  it('keeps an award bullet with no date', () => {
    expect(convertBulletToAward('Best Poster Award')).toEqual({
      value: {
        title: 'Best Poster Award',
        awarder: 'Unknown',
      },
    })
  })

  it('handles an entry that is a dict with no recognised keys', () => {
    // A NormalEntry in the projects section with a name but no dates is dropped;
    // this covers the fall-through branch that builds the "no text" message.
    const issues = issueCollector()

    convertSections({ skills: [{ name: 'Python' }] }, issues)

    expect(issues[0]?.message).not.toContain('The original text')
  })

  it('handles a dated entry with only a single date in an undated path', () => {
    // An entry with neither a range nor a single date yields no date fields.
    expect(
      convertExperience({
        company: 'Acme',
        position: 'Eng',
        highlights: ['Did some work that is long enough'],
      })
    ).toEqual({
      value: {
        name: 'Acme',
        position: 'Eng',
        summary: '- Did some work that is long enough',
      },
    })
  })

  it('omits the URL when a normal entry has no link and no date range end', () => {
    expect(convertNormalEntry({ name: 'Plain Project', date: '2021' })).toEqual(
      { value: { name: 'Plain Project', startDate: '2021', summary: '' } }
    )
  })

  it('includes a project end date when one is present', () => {
    expect(
      convertNormalEntry({
        name: 'P',
        start_date: '2020',
        end_date: '2021',
      })
    ).toMatchObject({ value: { endDate: '2021' } })
  })

  it('omits the URL when a publication has neither url nor DOI', () => {
    expect(
      convertPublication({ title: 'P', authors: ['A'], journal: 'J' })
    ).toMatchObject({ value: {} })
    expect(
      convertPublication({ title: 'P', authors: ['A'], journal: 'J' })
    ).not.toHaveProperty('value.url')
  })

  it('omits the release date when a publication has no date', () => {
    expect(
      convertPublication({ title: 'P', authors: ['A'], journal: 'J' })
    ).not.toHaveProperty('value.releaseDate')
  })

  it('handles a one-line entry with a null label', () => {
    expect(
      convertOneLineEntry({ label: null, details: 'X' } as never)
    ).toMatchObject({ error: { reason: 'missing-label' } })
  })

  it('names a missing social network when reporting it', () => {
    const issues = issueCollector()

    convertHeader({ name: 'John', social_networks: [{} as never] }, issues)

    expect(issues[0]?.message).toContain('""')
  })

  it('reports an education entry whose degree is an empty string', () => {
    const issues = issueCollector()

    convertSections(
      { education: [{ institution: 'X', area: 'CS', degree: '  ' }] },
      issues
    )

    expect(issues[0]?.message).toContain('(empty)')
  })

  it('reports an education entry whose degree is absent entirely', () => {
    const issues = issueCollector()

    convertSections({ education: [{ institution: 'X', area: 'CS' }] }, issues)

    expect(issues[0]?.message).toContain('(empty)')
  })

  it('reports an award entry with an empty bullet', () => {
    const issues = issueCollector()

    const content = convertSections({ honors: [{ bullet: '   ' }] }, issues)

    expect(content.awards).toBeUndefined()
    expect(issues[0]).toMatchObject({ kind: 'entry-skipped' })
  })

  it('keeps a publication summary when one is present', () => {
    expect(
      convertPublication({
        title: 'P',
        authors: ['A'],
        journal: 'J',
        summary: 'A useful abstract.',
      })
    ).toMatchObject({ value: { summary: 'A useful abstract.' } })
  })
})

describe(describeFailure, () => {
  it('produces a distinct, non-empty message for every reason', () => {
    const reasons: ConversionFailureReason[] = [
      'missing-area',
      'missing-company',
      'missing-institution',
      'missing-label',
      'missing-name',
      'missing-position',
      'missing-start-date',
      'missing-title',
      'text-too-short',
      'unmappable-degree',
      'unmappable-fluency',
      'unmappable-language',
    ]
    const messages = reasons.map((reason) =>
      describeFailure({ reason, detail: 'value' })
    )

    expect(new Set(messages).size).toBe(reasons.length)

    for (const message of messages) {
      expect(message.trim().length).toBeGreaterThan(0)
    }
  })

  it('includes the offending degree in an unmappable-degree message', () => {
    expect(
      describeFailure({ reason: 'unmappable-degree', detail: 'Habilitation' })
    ).toContain('Habilitation')
  })

  it('tolerates missing details for unmappable values', () => {
    for (const reason of [
      'unmappable-degree',
      'unmappable-fluency',
      'unmappable-language',
    ] as const) {
      expect(describeFailure({ reason })).toContain('""')
    }
  })
})

describe('reporting invariants', () => {
  /**
   * A document whose entries fail in different ways, so the tests below can
   * check that every failure is reported rather than assumed.
   */
  const brokenDocument = {
    cv: {
      name: 'Test Person',
      sections: {
        skills: [{ label: '   ', details: 'Python' }],
        education: [
          { institution: 'MIT', degree: 'BS', start_date: '2016' },
          { area: 'CS', degree: 'BS', start_date: '2016' },
          { institution: 'MIT', area: 'CS', degree: 'Habilitation' },
          { institution: 'MIT', area: 'CS', degree: 'BS' },
        ],
        projects: [{ name: 'No Date Project' }],
        experience: [{ company: 'Acme', highlights: ['did work'] }],
        publications: [{ authors: ['A'], journal: 'J' }],
        honors: [{ bullet: ' ' }],
        patents: [{ number: 'US123' }],
      },
    },
  }

  it('never drops an entry without reporting it', () => {
    const { resume, issues } = convertRenderCVDocument(brokenDocument as never)
    const sourceEntries = Object.values(
      brokenDocument.cv.sections as Record<string, unknown[]>
    ).reduce((total, entries) => total + entries.length, 0)
    const convertedEducation = resume.content.education?.length ?? 0
    const convertedSkills = resume.content.skills?.length ?? 0
    // Only the last education entry converts; everything else is dropped.
    expect(convertedEducation).toBe(1)
    expect(convertedSkills).toBe(0)

    // Every remaining entry must have produced at least one issue.
    expect(issues.length).toBeGreaterThanOrEqual(
      sourceEntries - convertedEducation - convertedSkills
    )
  })

  it('names the field that actually blocked each education entry', () => {
    const { issues } = convertRenderCVDocument(brokenDocument as never)
    const education = issues.filter((issue) =>
      issue.path.startsWith('cv.sections.education')
    )

    expect(education.map((issue) => issue.message)).toEqual([
      'Education entry dropped: `area` is required. The degree itself mapped fine, so only this field needs adding.',
      'Education entry dropped: `institution` is required.',
      'Education entry dropped: the degree "Habilitation" has no counterpart in YAMLResume\'s fixed degree list.',
    ])
  })

  it('always explains a drop, never emitting an empty message', () => {
    const { issues } = convertRenderCVDocument(brokenDocument as never)

    for (const issue of issues) {
      expect(issue.message.trim().length).toBeGreaterThan(0)
      expect(issue.message).not.toBe('undefined')
    }
  })

  it('reports the skill with an empty label instead of dropping it silently', () => {
    const { issues } = convertRenderCVDocument(brokenDocument as never)

    expect(issues).toContainEqual(
      expect.objectContaining({
        path: 'cv.sections.skills[0]',
        message: 'One-line entry dropped: `label` is required.',
      })
    )
  })

  it('reports a publication with no title by name', () => {
    const { issues } = convertRenderCVDocument(brokenDocument as never)

    expect(issues).toContainEqual(
      expect.objectContaining({
        path: 'cv.sections.publications[0]',
        message: 'Publication entry dropped: `title` is required.',
      })
    )
  })

  it('omits the original text when an entry has none to quote', () => {
    const { issues } = convertRenderCVDocument({
      cv: {
        name: 'Test Person',
        sections: {
          // A NormalEntry in a section with no structured mapping: it carries a
          // name, so `readStringEntry` returns nothing to quote back.
          skills: [{ name: 'Python' }],
        },
      },
    } as never)

    expect(issues).toHaveLength(1)
    expect(issues[0]?.message).not.toContain('The original text was')
  })

  it('quotes the original text when an entry has some', () => {
    const { issues } = convertRenderCVDocument({
      cv: {
        name: 'Test Person',
        sections: {
          // A BulletEntry in a section that only accepts one-line entries.
          skills: [{ bullet: 'Python, Go' }],
        },
      },
    } as never)

    expect(issues[0]?.message).toContain('The original text was: "Python, Go"')
  })
})

describe('real RenderCV fixtures', () => {
  const classic = yaml.parse(readFixture('rendercv-classic.yaml'))

  it('produces a resume that passes YAMLResume validation', () => {
    const { resume } = convertRenderCVDocument(classic)
    const result = ResumeSchema.safeParse(resume)

    expect(result.error?.issues ?? []).toEqual([])
    expect(result.success).toBe(true)
  })

  it('converts the sections it can express', () => {
    const { resume } = convertRenderCVDocument(classic)

    expect(resume.content.work?.length).toBe(5)
    expect(resume.content.education?.length).toBe(2)
    expect(resume.content.education?.[0]).toMatchObject({
      institution: 'Princeton University',
      degree: 'Doctor',
      startDate: '2018-09',
      endDate: '2023-05',
    })
    expect(resume.content.work?.[0]).toMatchObject({
      name: 'Nexus AI',
      position: 'Co-Founder & CTO',
      startDate: '2023-06',
    })
    // `end_date: present` must not become an explicit field.
    expect(resume.content.work?.[0]).not.toHaveProperty('endDate')
  })

  it('keeps nested-ish highlights as a single Markdown list item', () => {
    const { resume } = convertRenderCVDocument(classic)
    const summary = resume.content.work?.[2]?.summary ?? ''

    // RenderCV folds indented sub-bullets into the parent string, so the
    // converter can only preserve them as text.
    expect(summary).toContain('NEURIPS'.toLowerCase() === 'x' ? '' : 'NeurIPS')
    expect(summary.split('\n')[0]).toMatch(/^- /)
  })

  it('reports the sections that YAMLResume cannot express', () => {
    const { issues } = convertRenderCVDocument(classic)
    const dropped = issues
      .filter((issue) => issue.kind === 'section-dropped')
      .map((issue) => issue.path)

    expect(dropped).toEqual(
      expect.arrayContaining([
        'cv.sections.Welcome to RenderCV',
        'cv.sections.patents',
        'cv.sections.invited_talks',
      ])
    )
  })

  it('reports awards that need an awarder', () => {
    const { issues } = convertRenderCVDocument(classic)
    const awards = issues.filter((issue) =>
      issue.path.startsWith('cv.sections.selected_honors')
    )

    expect(awards.length).toBeGreaterThan(0)
    expect(
      awards.every((issue) => issue.kind === 'entry-needs-attention')
    ).toBe(true)
  })

  it('maps the header', () => {
    const { resume } = convertRenderCVDocument(classic)

    expect(resume.content.basics).toMatchObject({
      name: 'John Doe',
      email: 'john.doe@email.com',
      url: 'https://rendercv.com/',
    })
    expect(resume.content.location).toEqual({
      city: 'San Francisco',
      region: 'CA',
    })
    expect(resume.content.profiles).toEqual([
      { network: 'LinkedIn', username: 'rendercv' },
      { network: 'GitHub', username: 'rendercv' },
    ])
  })

  it('converts the sample-entries fixture within a realistic document', () => {
    const entries = yaml.parse(readFixture('rendercv-sample-entries.yaml'))
    const document = {
      cv: {
        name: 'Sample Person',
        sections: {
          'Education and Training': [entries.education_entry],
          experience: [entries.experience_entry],
          projects: [entries.normal_entry],
          publications: [entries.publication_entry],
          skills: [entries.one_line_entry],
        },
      },
    }

    const { resume } = convertRenderCVDocument(document)
    const result = ResumeSchema.safeParse(resume)

    expect(result.success).toBe(true)
    expect(resume.content.education?.[0]?.degree).toBe('Bachelor')
    expect(resume.content.skills?.[0]).toMatchObject({
      name: 'Programming',
      keywords: ['Python', 'C++', 'JavaScript', 'MATLAB'],
    })
  })
})
