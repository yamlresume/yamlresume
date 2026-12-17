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

import { beforeEach, describe, expect, it } from 'vitest'

import type { ImageAsset, Resume } from '@/models'
import { Renderer } from './base'

// Create a concrete implementation for testing
class TestRenderer extends Renderer {
  image(): ImageAsset | undefined {
    return this.getImage()
  }

  renderPreamble(): string {
    return '\\documentclass{article}'
  }

  renderBasics(): string {
    return `${this.resume.content?.basics?.name || ''}`
  }

  renderSummary(): string {
    return `${this.resume.content?.basics?.summary || ''}`
  }

  renderLocation(): string {
    return `${this.resume.content?.location?.city || ''}`
  }

  // Implement other abstract methods with minimal functionality
  renderProfiles(): string {
    return ''
  }
  renderEducation(): string {
    return ''
  }
  renderWork(): string {
    return ''
  }
  renderLanguages(): string {
    return ''
  }
  renderSkills(): string {
    return ''
  }
  renderAwards(): string {
    return ''
  }
  renderCertificates(): string {
    return ''
  }
  renderPublications(): string {
    return ''
  }
  renderReferences(): string {
    return ''
  }
  renderProjects(): string {
    return ''
  }
  renderInterests(): string {
    return ''
  }
  renderVolunteer(): string {
    return ''
  }
  render(): string {
    return ''
  }

  protected joinSections(sections: string[]): string {
    return sections.filter((s) => s.trim() !== '').join('\n')
  }
}

describe('Renderer', () => {
  let mockResume: Resume
  let renderer: TestRenderer

  beforeEach(() => {
    mockResume = {
      content: {
        basics: {
          name: 'John Doe',
          summary: 'Software Engineer',
        },
        location: {
          city: 'San Francisco',
          region: 'California',
        },
      },
    } as Resume

    renderer = new TestRenderer(mockResume, 0)
  })

  describe('constructor', () => {
    it('should initialize with a resume', () => {
      expect(renderer.resume).toBe(mockResume)
    })
  })

  describe('rendering methods', () => {
    it('should render preamble', () => {
      expect(renderer.renderPreamble()).toBe('\\documentclass{article}')
    })

    it('should render basics with name', () => {
      expect(renderer.renderBasics()).toBe('John Doe')
    })

    it('should render summary', () => {
      expect(renderer.renderSummary()).toBe('Software Engineer')
    })

    it('should render location', () => {
      expect(renderer.renderLocation()).toBe('San Francisco')
    })

    it('should handle missing data gracefully', () => {
      const emptyResume = {} as Resume
      const emptyRenderer = new TestRenderer(emptyResume, 0)

      expect(emptyRenderer.renderBasics()).toBe('')
      expect(emptyRenderer.renderSummary()).toBe('')
      expect(emptyRenderer.renderLocation()).toBe('')
    })
  })
})

describe('Renderer.getImage', () => {
  const image: ImageAsset = {
    path: 'image.png',
    data: new Uint8Array([1, 2, 3]),
    mimeType: 'image/png',
    width: 1,
    height: 1,
  }

  it('should return undefined when no image is loaded', () => {
    const renderer = new TestRenderer({ layouts: [] } as unknown as Resume, 0)

    expect(renderer.assets).toEqual({})
    expect(renderer.image()).toBeUndefined()
  })

  it('should return the loaded image unless showImage is false', () => {
    const tests = [
      { layouts: undefined, expected: image },
      { layouts: [{ engine: 'html' }], expected: image },
      {
        layouts: [{ engine: 'html', advanced: { showImage: true } }],
        expected: image,
      },
      {
        layouts: [{ engine: 'html', advanced: { showImage: false } }],
        expected: undefined,
      },
    ]

    for (const { layouts, expected } of tests) {
      const renderer = new TestRenderer({ layouts } as unknown as Resume, 0)
      renderer.assets = { image }

      expect(renderer.image()).toBe(expected)
    }
  })
})
