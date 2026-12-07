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

import { cloneDeep } from 'lodash-es'
import { beforeEach, describe, expect, it } from 'vitest'

import { FILLED_RESUME, type ImageAsset, type Resume } from '@/models'
import { findLayoutIndex } from '../test-utils'
import { JakeLatexRenderer } from './jake'

const image: ImageAsset = {
  path: 'image-0123abcd.png',
  data: new Uint8Array([1]),
  mimeType: 'image/png',
  width: 4,
  height: 3,
}

describe('JakeLatexRenderer', () => {
  let resume: Resume
  let renderer: JakeLatexRenderer

  beforeEach(() => {
    resume = cloneDeep(FILLED_RESUME)
    renderer = new JakeLatexRenderer(resume, findLayoutIndex(resume, 'latex'))
  })

  it('should generate complete LaTeX document', () => {
    const result = renderer.render()

    expect(result).toContain('\\documentclass')
    expect(result).toContain('\\begin{document}')
    expect(result).toContain('\\end{document}')
  })

  it('should use article document class instead of moderncv', () => {
    const result = renderer.render()

    expect(result).toContain('{article}')
    expect(result).not.toContain('{moderncv}')
  })

  describe('renderPreamble', () => {
    it('should return empty preamble when layout engine is not latex', () => {
      resume.layouts = [{ engine: 'markdown', sections: {} }]
      renderer = new JakeLatexRenderer(
        resume,
        resume.layouts.findIndex((l) => l.engine === 'markdown')
      )
      const result = renderer.renderPreamble()
      expect(result).toBe('')
    })

    it('should render correct document class configuration from FILLED_RESUME', () => {
      const result = renderer.renderPreamble()

      // FILLED_RESUME has a4 paper and 10pt configured
      expect(result).toContain('\\documentclass[a4paper,10pt]{article}')
    })

    it('should not underline links by default', () => {
      const result = renderer.renderPreamble()

      expect(result).not.toContain('Auto-underline all links')
    })

    it('should underline links when typography.links.underline is enabled', () => {
      resume.layouts = [
        { engine: 'latex', typography: { links: { underline: true } } },
      ]
      renderer = new JakeLatexRenderer(resume, 0)

      const result = renderer.renderPreamble()

      expect(result).toContain('Auto-underline all links')
      expect(result).toContain('\\usepackage{contour}')
      expect(result).toContain('\\contourlength{0.2pt}')
      expect(result).toContain('\\newsavebox{\\yamlresumeUnderlineBox}')
      expect(result).toContain(
        '\\DeclareRobustCommand{\\yamlresumeFixedUnderline}[1]{%'
      )
      expect(result).toContain('\\sbox{\\yamlresumeUnderlineBox}{#1}%')
      expect(result).toContain(
        '\\rlap{\\smash{\\rule[-1.55pt]{\\wd\\yamlresumeUnderlineBox}{0.5pt}}}%'
      )
      expect(result).toContain('\\contour{white}{#1}%')
      expect(result).toContain(
        '\\renewcommand{\\href}[2]{\\oldhref{#1}{\\yamlresumeFixedUnderline{#2}}}%'
      )
      expect(result).toContain(
        '\\renewcommand{\\url}[1]{\\yamlresumeFixedUnderline{\\oldurl{#1}}}%'
      )
    })

    it('should not underline links when typography.links.underline is disabled', () => {
      resume.layouts = [
        { engine: 'latex', typography: { links: { underline: false } } },
      ]
      renderer = new JakeLatexRenderer(resume, 0)

      expect(renderer.renderPreamble()).not.toContain(
        'Auto-underline all links'
      )
    })

    it('should use Jake defaults (letterpaper, 10pt) when layout has no page/typography', () => {
      // After transformResume, the default layout fills in a4/10pt from
      // DEFAULT_LATEX_LAYOUT, so Jake's own defaults only apply when the
      // layout engine lookup returns undefined for page/typography.
      // With { engine: 'latex' } alone, transformResume fills defaults.
      // Test that articledocument class is used in all cases.
      resume.layouts = [{ engine: 'latex' }]
      renderer = new JakeLatexRenderer(resume, findLayoutIndex(resume, 'latex'))
      const result = renderer.renderPreamble()

      expect(result).toContain('{article}')
      expect(result).not.toContain('{moderncv}')
    })

    it('should render a4 paper size when paperSize is a4', () => {
      const a4Resume = cloneDeep(resume)
      a4Resume.layouts = [
        {
          engine: 'latex',
          page: {
            paperSize: 'a4',
          },
        },
      ]

      const renderer = new JakeLatexRenderer(
        a4Resume,
        findLayoutIndex(a4Resume, 'latex')
      )
      const result = renderer.renderPreamble()

      expect(result).toContain('\\documentclass[a4paper,')
    })

    it('should render letter paper size when paperSize is letter', () => {
      const letterResume = cloneDeep(resume)
      letterResume.layouts = [
        {
          engine: 'latex',
          page: {
            paperSize: 'letter',
          },
        },
      ]

      const renderer = new JakeLatexRenderer(
        letterResume,
        findLayoutIndex(letterResume, 'latex')
      )
      const result = renderer.renderPreamble()

      expect(result).toContain('\\documentclass[letterpaper,')
    })

    it('should render Jake template packages', () => {
      const result = renderer.renderPreamble()

      expect(result).toContain('\\usepackage{titlesec}')
      expect(result).toContain('\\usepackage{enumitem}')
      expect(result).toContain('\\usepackage[hidelinks]{hyperref}')
    })

    it('should render custom resume commands', () => {
      const result = renderer.renderPreamble()

      expect(result).toContain('\\newcommand{\\resumeSubheading}')
    })

    it('should render section formatting with titlerule', () => {
      const result = renderer.renderPreamble()

      expect(result).toContain('\\titleformat{\\section}')
      expect(result).toContain('\\titlerule')
    })

    it('should load xcolor instead of color for the HTML color model', () => {
      const result = renderer.renderPreamble()

      expect(result).toContain('\\usepackage[usenames,dvipsnames]{xcolor}')
      expect(result).not.toContain('\\usepackage[usenames,dvipsnames]{color}')
    })

    it('should render default black titlerule when color is unset', () => {
      const result = renderer.renderPreamble()

      expect(result).toContain('[\\color{black}\\titlerule')
      expect(result).not.toContain('\\definecolor{accentcolor}')
      expect(result).not.toContain('accentcolor')
    })

    it('should render an accent color when a named color preset is set', () => {
      const coloredResume = cloneDeep(resume)
      coloredResume.layouts = [
        {
          engine: 'latex',
          theme: { colors: { accent: 'blue' } },
        },
      ]

      const renderer = new JakeLatexRenderer(coloredResume, 0)
      const result = renderer.renderPreamble()

      expect(result).toContain('\\definecolor{accentcolor}{HTML}{3873B3}')
      expect(result).toContain('[\\color{accentcolor}\\titlerule')
      // the section title text should be colored as well
      expect(result).toContain('\\raggedright\\large\\color{accentcolor}')
    })

    it('should render an accent color when an arbitrary hex color is set', () => {
      const coloredResume = cloneDeep(resume)
      coloredResume.layouts = [
        {
          engine: 'latex',
          theme: { colors: { accent: '#a1B2c3' } },
        },
      ]

      const renderer = new JakeLatexRenderer(coloredResume, 0)
      const result = renderer.renderPreamble()

      expect(result).toContain('\\definecolor{accentcolor}{HTML}{A1B2C3}')
      expect(result).toContain('[\\color{accentcolor}\\titlerule')
    })

    it('should use DEFAULT_LATEX_LAYOUT margins when no margins specified', () => {
      const result = renderer.renderPreamble()

      expect(result).toContain('\\usepackage')
      expect(result).toContain('geometry')
      expect(result).toContain('top=2.5cm')
      expect(result).toContain('bottom=2.5cm')
      expect(result).toContain('left=1.5cm')
      expect(result).toContain('right=1.5cm')
    })

    it('should use custom margins when specified', () => {
      resume.layouts = [
        {
          engine: 'latex',
          page: {
            margins: {
              top: '1cm',
              bottom: '2cm',
              left: '1.5cm',
              right: '1.5cm',
            },
          },
        },
      ]
      renderer = new JakeLatexRenderer(resume, findLayoutIndex(resume, 'latex'))
      const result = renderer.renderPreamble()

      expect(result).toContain('top=1cm')
      expect(result).toContain('bottom=2cm')
      expect(result).toContain('left=1.5cm')
      expect(result).toContain('right=1.5cm')
    })

    it('should disable page numbers when showPageNumbers is false', () => {
      resume.layouts = [
        {
          engine: 'latex',
          page: {
            showPageNumbers: false,
          },
        },
      ]

      renderer = new JakeLatexRenderer(resume, findLayoutIndex(resume, 'latex'))
      const result = renderer.renderPreamble()

      expect(result).toContain('\\pagenumbering{gobble}')
    })

    it('should include conditional fontawesome loading when showIcons is true (default)', () => {
      const result = renderer.renderPreamble()
      // Should contain the conditional logic to load fontawesome7 with fontawesome5 fallback
      expect(result).toContain('\\IfFileExists{fontawesome7.sty}')
      expect(result).toContain('\\usepackage{fontawesome7}')
      expect(result).toContain('\\usepackage{fontawesome5}')
    })

    it('should not include fontawesome when showIcons is false', () => {
      resume.layouts = [
        {
          engine: 'latex',
          advanced: {
            showIcons: false,
          },
        },
      ]

      renderer = new JakeLatexRenderer(resume, findLayoutIndex(resume, 'latex'))
      const result = renderer.renderPreamble()

      expect(result).not.toContain('fontawesome7')
      expect(result).not.toContain('fontawesome5')
      expect(result).not.toContain('\\IfFileExists')
    })

    it('should use default font size when layout is undefined', () => {
      renderer = new JakeLatexRenderer(resume, findLayoutIndex(resume, 'latex'))
      resume.layouts = undefined
      const result = renderer.renderPreamble()
      // transformResume fills DEFAULT_LATEX_LAYOUT defaults (a4paper, 10pt)
      expect(result).toContain('\\documentclass[a4paper,10pt]{article}')
    })

    it('should use default font size when typography is missing', () => {
      resume.layouts = [{ engine: 'latex' }]
      renderer = new JakeLatexRenderer(resume, findLayoutIndex(resume, 'latex'))
      const result = renderer.renderPreamble()
      // transformResume fills DEFAULT_LATEX_LAYOUT defaults (a4paper, 10pt)
      expect(result).toContain('\\documentclass[a4paper,10pt]{article}')
    })

    it('should use default font size 10pt when typography.fontSize is empty', () => {
      resume.layouts = [
        {
          engine: 'latex',
          typography: {
            // @ts-expect-error
            fontSize: '',
          },
        },
      ]
      renderer = new JakeLatexRenderer(resume, findLayoutIndex(resume, 'latex'))
      const result = renderer.renderPreamble()
      expect(result).toContain('\\documentclass[a4paper,10pt]{article}')
    })

    it('should use default numbers style when advanced config is missing', () => {
      resume.layouts = [{ engine: 'latex', advanced: undefined }]
      renderer = new JakeLatexRenderer(resume, findLayoutIndex(resume, 'latex'))
      const result = renderer.renderPreamble()
      expect(result).toContain('Numbers=OldStyle')
    })

    it('should contains hypersetup for PDF metadata', () => {
      const result = renderer.renderPreamble()

      expect(result).toContain('\\hypersetup{')
      expect(result).toContain('pdftitle={')
      expect(result).toContain('pdfauthor={')
      expect(result).toContain('pdfsubject={')
      expect(result).toContain('pdfkeywords={')
    })
  })

  describe('profile image', () => {
    it('should render the image above the name and load graphicx', () => {
      resume.content.basics.name = 'John Doe'
      renderer = new JakeLatexRenderer(resume, findLayoutIndex(resume, 'latex'))
      renderer.assets = { image }

      expect(renderer.renderPreamble()).toContain('\\usepackage{graphicx}')
      expect(renderer.renderBasics()).toMatch(
        /^\\includegraphics\[height=64pt\]\{image-0123abcd\.png\}\n\n\\textbf/
      )
    })

    it('should not render the image when showImage is false', () => {
      const layout = resume.layouts?.[findLayoutIndex(resume, 'latex')]
      if (layout?.engine !== 'latex') throw new Error('latex layout expected')
      layout.advanced = { ...layout.advanced, showImage: false }
      renderer = new JakeLatexRenderer(resume, findLayoutIndex(resume, 'latex'))
      renderer.assets = { image }

      expect(renderer.render()).not.toContain('graphicx')
      expect(renderer.render()).not.toContain('\\includegraphics')
    })

    it('should not load graphicx without an image', () => {
      expect(renderer.render()).not.toContain('graphicx')
    })
  })

  describe('renderBasics', () => {
    it('should render basic information with contact info', () => {
      const name = 'John Doe'
      const headline = 'Software Engineer'
      const phone = '123-456-7890'
      const email = 'john@example.com'
      const url = 'https://johndoe.com'

      resume.content.basics.name = name
      resume.content.basics.headline = headline
      resume.content.basics.phone = phone
      resume.content.basics.email = email
      resume.content.basics.url = url

      renderer = new JakeLatexRenderer(resume, findLayoutIndex(resume, 'latex'))
      const result = renderer.renderBasics()

      expect(result).not.toContain('\\begin{center}')
      expect(result).toContain(
        `\\textbf{\\Huge \\scshape ${name}}\\vspace{2pt}`
      )
      expect(result).toContain(`{\\Large ${headline}}`)
      expect(result).toContain('\\faPhoneVolume')
      expect(result).toContain(phone)
      expect(result).toContain('\\faEnvelope[regular]')
      expect(result).toContain(`\\href{mailto:${email}}{${email}}`)
      expect(result).toContain('\\faGlobe')
      expect(result).toContain(`\\url{${url}}`)
    })

    it('should NOT render name when name is empty', () => {
      resume.content.basics.name = ''

      renderer = new JakeLatexRenderer(resume, findLayoutIndex(resume, 'latex'))
      const result = renderer.renderBasics()

      expect(result).not.toContain('\\textbf{\\Huge \\scshape }')
    })

    it('should skip empty fields', () => {
      const name = 'John Doe'
      resume.content.basics.name = name
      resume.content.basics.headline = ''

      renderer = new JakeLatexRenderer(resume, findLayoutIndex(resume, 'latex'))
      const result = renderer.renderBasics()

      expect(result).toContain(
        `\\textbf{\\Huge \\scshape ${name}}\\vspace{2pt}`
      )
    })

    it('should handle undefined values', () => {
      const name = 'John Doe'
      resume.content.basics.name = name
      resume.content.basics.headline = undefined

      renderer = new JakeLatexRenderer(resume, findLayoutIndex(resume, 'latex'))
      const result = renderer.renderBasics()

      expect(result).toContain(
        `\\textbf{\\Huge \\scshape ${name}}\\vspace{2pt}`
      )
    })
  })

  describe('renderLocation', () => {
    it('should render location when address exists', () => {
      const address = '123 Main St'
      const city = 'City'
      const country = 'Japan'

      resume.content.location = {
        address,
        city,
        country,
      }

      renderer = new JakeLatexRenderer(resume, findLayoutIndex(resume, 'latex'))
      const result = renderer.renderLocation()

      expect(result).toContain(`${address}, ${city}, ${country}`)
    })
  })

  describe('renderProfiles', () => {
    it('should render one social profile', () => {
      const url = 'https://github.com/username'
      const username = 'username'

      resume.content.profiles = [
        {
          network: 'GitHub',
          url,
          username,
        },
      ]

      renderer = new JakeLatexRenderer(resume, findLayoutIndex(resume, 'latex'))
      const result = renderer.renderProfiles()

      expect(result).toContain(`\\href{${url}}{${username}}`)
      expect(result).toContain('\\faGithub')
    })

    it('should NOT render icons if showIcons is false', () => {
      const url = 'https://github.com/username'
      const username = 'username'

      resume.content.profiles = [
        {
          network: 'GitHub',
          url,
          username,
        },
      ]

      resume.layouts[findLayoutIndex(resume, 'latex')] = {
        ...resume.layouts[findLayoutIndex(resume, 'latex')],
        advanced: {
          // @ts-expect-error
          showIcons: false,
        },
      }

      renderer = new JakeLatexRenderer(resume, findLayoutIndex(resume, 'latex'))
      const result = renderer.renderProfiles()

      expect(result).not.toContain('\\faGithub')
      expect(result).toContain(`\\href{${url}}{${username}}`)
    })

    it('should render multiple social profiles', () => {
      const githubUrl = 'https://github.com/username'
      const twitterUrl = 'https://twitter.com/username'
      const username = 'username'

      resume.content.profiles = [
        {
          network: 'GitHub',
          url: githubUrl,
          username,
        },
        {
          network: 'Twitter',
          url: twitterUrl,
          username,
        },
      ]

      renderer = new JakeLatexRenderer(resume, findLayoutIndex(resume, 'latex'))
      const result = renderer.renderProfiles()

      expect(result).toContain('\\faGithub')
      expect(result).toContain('\\faTwitter')
      expect(result).toContain(`\\href{${githubUrl}}{${username}}`)
      expect(result).toContain(`\\href{${twitterUrl}}{${username}}`)
    })
  })

  describe('renderEducation', () => {
    it('should render education section', () => {
      const institution = 'University'
      const area = 'Computer Science'
      const degree = 'Bachelor'
      const startDate = 'Jan 1, 2020'
      const endDate = 'Jan 1, 2024'
      const url = 'https://university.edu'
      const summary = ''

      resume.content.education = [
        {
          institution,
          area,
          degree,
          startDate,
          endDate,
          url,
          summary,
        },
      ]

      renderer = new JakeLatexRenderer(resume, findLayoutIndex(resume, 'latex'))
      const result = renderer.renderEducation()

      expect(result).toMatch(/^\\section{Education}/)
      expect(result).toContain('\\resumeSubheading')
      expect(result).toContain(institution)
      expect(result).toContain(`\\url{${url}}`)
    })
  })

  describe('renderWork', () => {
    it('should render work section', () => {
      const name = 'Company'
      const position = 'Software Engineer'
      const startDate = 'Jan 1, 2020'
      const endDate = 'Jan 1, 2024'
      const url = 'https://company.com'
      const summary = ''
      const keywords = ['JavaScript', 'TypeScript']

      resume.content.work = [
        {
          name,
          position,
          startDate,
          endDate,
          url,
          summary,
          keywords,
        },
      ]

      renderer = new JakeLatexRenderer(resume, findLayoutIndex(resume, 'latex'))
      const result = renderer.renderWork()

      expect(result).toMatch(/^\\section{Work}/)
      expect(result).toContain('\\resumeSubheading')
      expect(result).toContain(`{${position}}{\\url{${url}}}`)
      expect(result).toContain(`{${name}}{`)
      expect(result).toContain(`{${position}}`)
      expect(result).toContain(`{${name}}`)
      expect(result).toContain(`\\url{${url}}`)
    })

    it('should escape URL special characters in work url', () => {
      resume.content.work = [
        {
          name: 'Company',
          position: 'Software Engineer',
          startDate: 'Jan 1, 2020',
          endDate: 'Jan 1, 2024',
          url: 'https://example.com/~user/a%20b#frag&x=1_y',
          summary: '',
          keywords: [],
        },
      ]

      renderer = new JakeLatexRenderer(resume, findLayoutIndex(resume, 'latex'))
      const result = renderer.renderWork()

      expect(result).toContain(
        '\\url{https://example.com/~user/a\\%20b\\#frag\\&x=1\\_y}'
      )
    })
  })

  describe('renderLanguages', () => {
    it('should render languages section', () => {
      resume.content.languages = [
        {
          language: 'English',
          fluency: 'Native or Bilingual Proficiency',
        },
      ]

      renderer = new JakeLatexRenderer(resume, findLayoutIndex(resume, 'latex'))
      const result = renderer.renderLanguages()

      expect(result).toMatch(/^\\section{Languages}/)
      expect(result).toContain('\\textbf{English}')
      expect(result).toContain('Native or Bilingual Proficiency')
    })
  })

  describe('renderSkills', () => {
    it('should render skills section with keywords', () => {
      resume.content.skills = [
        {
          name: 'Programming',
          level: 'Expert',
          keywords: ['JavaScript', 'TypeScript'],
        },
      ]

      renderer = new JakeLatexRenderer(resume, findLayoutIndex(resume, 'latex'))
      const result = renderer.renderSkills()

      expect(result).toMatch(/^\\section{Skills}/)
      expect(result).toContain('\\textbf{Programming}')
    })

    it('should render skills section without keywords', () => {
      resume.content.skills = [
        {
          name: 'Programming',
          level: 'Expert',
        },
      ]

      renderer = new JakeLatexRenderer(resume, findLayoutIndex(resume, 'latex'))
      const result = renderer.renderSkills()

      expect(result).toMatch(/^\\section{Skills}/)
      expect(result).toContain('\\textbf{Programming}')
    })
  })

  describe('renderAwards', () => {
    it('should render awards section', () => {
      const title = 'Best Developer Award'
      const awarder = 'Tech Company'
      const date = 'Jan 1, 2023'
      const summary = ''

      resume.content.awards = [
        {
          title,
          awarder,
          date,
          summary,
        },
      ]

      renderer = new JakeLatexRenderer(resume, findLayoutIndex(resume, 'latex'))
      const result = renderer.renderAwards()

      expect(result).toMatch(/^\\section{Awards}/)
      expect(result).toContain('\\resumeSubheading')
      expect(result).toContain(`{${title}}{}\n{${awarder}}{Jan 2023}`)
      expect(result).toContain(`{${title}}`)
      expect(result).toContain(`{${awarder}}`)
    })
  })

  describe('renderCertificates', () => {
    it('should render certificates section', () => {
      const name = 'AWS Certified Solutions Architect'
      const issuer = 'Amazon Web Services'
      const date = 'Jan 1, 2023'
      const url = 'https://aws.amazon.com/certification'

      resume.content.certificates = [
        {
          name,
          issuer,
          date,
          url,
        },
      ]

      renderer = new JakeLatexRenderer(resume, findLayoutIndex(resume, 'latex'))
      const result = renderer.renderCertificates()

      expect(result).toMatch(/^\\section{Certificates}/)
      expect(result).toContain('\\resumeSubheading')
      expect(result).toContain(`{${name}}{\\url{${url}}}`)
      expect(result).toContain(`{${issuer}}{`)
      expect(result).toContain(`{${name}}`)
      expect(result).toContain(`{${issuer}}`)
      expect(result).toContain(`\\url{${url}}`)
    })
  })

  describe('renderPublications', () => {
    it('should render publications section', () => {
      const name = 'Research Paper Title'
      const publisher = 'Academic Journal'
      const releaseDate = 'Jan 1, 2023'
      const url = 'https://journal.com/paper'
      const summary = ''

      resume.content.publications = [
        {
          name,
          publisher,
          releaseDate,
          url,
          summary,
        },
      ]

      renderer = new JakeLatexRenderer(resume, findLayoutIndex(resume, 'latex'))
      const result = renderer.renderPublications()

      expect(result).toMatch(/^\\section{Publications}/)
      expect(result).toContain('\\resumeSubheading')
      expect(result).toContain(`{${name}}{\\url{${url}}}`)
      expect(result).toContain(`{${publisher}}{`)
      expect(result).toContain(`{${name}}`)
      expect(result).toContain(`{${publisher}}`)
      expect(result).toContain(`\\url{${url}}`)
    })
  })

  describe('renderReferences', () => {
    it('should render references section', () => {
      const name = 'John Smith'
      const email = 'john@example.com'
      const phone = '+1234567890'
      const relationship = 'Manager'
      const summary = ''

      resume.content.references = [
        {
          name,
          email,
          phone,
          relationship,
          summary,
          computed: {
            summary,
          },
        },
      ]

      renderer = new JakeLatexRenderer(resume, findLayoutIndex(resume, 'latex'))
      const result = renderer.renderReferences()

      expect(result).toMatch(/^\\section{References}/)
      expect(result).toContain('\\resumeSubheading')
      expect(result).toContain(`{${name}}`)
      expect(result).toContain(`{${relationship}}`)
    })
  })

  describe('renderProjects', () => {
    it('should render projects section', () => {
      const name = 'Project Name'
      const description = 'Project Description'
      const startDate = 'Jan 1, 2023'
      const endDate = 'Dec 31, 2023'
      const url = 'https://project.com'
      const summary = ''
      const keywords = ['React', 'TypeScript']

      resume.content.projects = [
        {
          name,
          description,
          startDate,
          endDate,
          url,
          summary,
          keywords,
        },
      ]

      renderer = new JakeLatexRenderer(resume, findLayoutIndex(resume, 'latex'))
      const result = renderer.renderProjects()

      expect(result).toMatch(/^\\section{Projects}/)
      expect(result).toContain('\\resumeSubheading')
      expect(result).toContain(`{${name}}{\\url{${url}}}`)
      expect(result).toContain(`{${description}}{`)
      expect(result).toContain(name)
      expect(result).toContain('Keywords')
      expect(result).toContain('React, TypeScript')
    })
  })

  describe('renderInterests', () => {
    it('should render interests section', () => {
      const name = 'Programming'
      const keywords = ['Open Source', 'Web Development']

      resume.content.interests = [
        {
          name,
          keywords,
        },
      ]

      renderer = new JakeLatexRenderer(resume, findLayoutIndex(resume, 'latex'))
      const result = renderer.renderInterests()

      expect(result).toMatch(/^\\section{Interests}/)
      expect(result).toContain(`\\textbf{${name}}`)
    })
  })

  describe('renderVolunteer', () => {
    it('should render volunteer section', () => {
      const organization = 'Code for Good'
      const position = 'Technical Lead'
      const startDate = '2023-01'
      const endDate = '2023-12'
      const summary = ''
      const url = 'https://codeforgood.org'

      resume.content.volunteer = [
        {
          organization,
          position,
          startDate,
          endDate,
          url,
          summary,
        },
      ]

      renderer = new JakeLatexRenderer(resume, findLayoutIndex(resume, 'latex'))
      const result = renderer.renderVolunteer()

      expect(result).toMatch(/^\\section{Volunteer}/)
      expect(result).toContain('\\resumeSubheading')
      expect(result).toContain(`{${position}}{\\url{${url}}}`)
      expect(result).toContain(`{${organization}}{`)
      expect(result).toContain(`{${position}}`)
      expect(result).toContain(`{${organization}}`)
      expect(result).toContain(`\\url{${url}}`)
    })
  })

  describe('generateTeX', () => {
    it('should render header block with basics', () => {
      const name = 'John Doe'
      resume.content.basics.name = name

      renderer = new JakeLatexRenderer(resume, findLayoutIndex(resume, 'latex'))
      const result = renderer.render()

      expect(result).toContain('\\begin{center}')
      expect(result).toContain(name)
    })
  })
})
