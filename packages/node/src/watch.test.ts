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

import { YAMLResumeError } from '@yamlresume/core'
import { createMockLogger, getFixture } from '@yamlresume/testing'
import chokidar, { type ChokidarOptions, type FSWatcher } from 'chokidar'
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  type MockInstance,
  vi,
} from 'vitest'
import * as build from './build'
import { watchResumeFile } from './watch'

// Shared helpers to reduce duplication across suites
type Handlers = Record<string, Array<(path?: string) => void>>

function installChokidarWatchSpy(handlers: Handlers) {
  return vi
    .spyOn(chokidar, 'watch')
    .mockImplementation(
      (_paths: string | string[], _options?: ChokidarOptions): FSWatcher => {
        const watcher = {
          on: vi.fn((event: string, handler: (path?: string) => void) => {
            if (!handlers[event]) {
              handlers[event] = []
            }

            handlers[event].push(handler)
          }),
          add: vi.fn(),
          close: vi.fn(),
        }

        return watcher as unknown as FSWatcher
      }
    )
}

describe(watchResumeFile, () => {
  const resumePath = getFixture(__dirname, 'software-engineer.yml')
  let buildResumeFileSpy: MockInstance<typeof build.buildResumeFile>
  let logger: ReturnType<typeof createMockLogger>
  let chokidarWatchSpy: MockInstance<typeof chokidar.watch>
  let handlers: Handlers

  beforeEach(() => {
    logger = createMockLogger()
    buildResumeFileSpy = vi
      .spyOn(build, 'buildResumeFile')
      .mockResolvedValue({ outputs: [], failures: [] })

    handlers = {
      change: [],
      add: [],
    }
    chokidarWatchSpy = installChokidarWatchSpy(handlers)
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it('should perform initial build and start watching', async () => {
    const watcher = watchResumeFile(resumePath, {
      pdf: false,
      validate: true,
      output: '/tmp/foo',
      timeout: 42,
      engines: ['latex'],
      logger,
    })

    // initial build
    await vi.waitFor(() => {
      expect(buildResumeFileSpy).toHaveBeenCalledTimes(1)
    })
    expect(buildResumeFileSpy).toHaveBeenCalledWith(resumePath, {
      pdf: false,
      validate: true,
      output: '/tmp/foo',
      timeout: 42,
      engines: ['latex'],
      logger,
    })
    expect(logger.start).toHaveBeenCalledTimes(1)
    expect(chokidarWatchSpy).toHaveBeenCalledTimes(1)

    // trigger one change via registered handler
    for (const h of handlers.change) {
      h('software-engineer.yml')
    }
    await vi.waitFor(() => {
      expect(buildResumeFileSpy).toHaveBeenCalledTimes(2)
    })

    // cleanup
    watcher.close()
  })

  it('should watch the local profile image returned by the build', async () => {
    buildResumeFileSpy.mockResolvedValue({
      outputs: [],
      failures: [],
      imagePath: '/tmp/avatar.png',
    })

    const watcher = watchResumeFile(resumePath, { pdf: false, logger })

    await vi.waitFor(() => {
      expect(watcher.add).toHaveBeenCalledWith('/tmp/avatar.png')
    })

    watcher.close()
  })

  it('should trigger on add events (atomic saves)', async () => {
    const watcher = watchResumeFile(resumePath, {
      pdf: true,
      validate: true,
      logger,
    })

    // initial build
    await vi.waitFor(() => {
      expect(buildResumeFileSpy).toHaveBeenCalledTimes(1)
    })

    // Simulate add event to reflect atomic save behavior with chokidar
    for (const h of handlers.add) {
      h('software-engineer.yml')
    }
    await vi.waitFor(() => {
      expect(buildResumeFileSpy).toHaveBeenCalledTimes(2)
    })

    watcher.close()
  })

  it('should coalesce events during a build into a single follow-up build', async () => {
    // initial build (no events since watcher not yet registered)
    buildResumeFileSpy.mockImplementationOnce(async () => ({
      outputs: [],
      failures: [],
    }))

    // second call: during active build, emit multiple events -> one follow-up
    buildResumeFileSpy.mockImplementationOnce(async () => {
      for (const h of handlers.change) {
        h('software-engineer.yml')
      }
      for (const h of handlers.add) {
        h('software-engineer.yml')
      }
      for (const h of handlers.change) {
        h('software-engineer.yml')
      }

      return { outputs: [], failures: [] }
    })

    const watcher = watchResumeFile(resumePath, {
      pdf: true,
      validate: true,
      logger,
    })

    // Calls: 1 (initial) + 1 (triggered) + 1 (coalesced follow-up) = 3
    await vi.waitFor(() => {
      expect(buildResumeFileSpy).toHaveBeenCalledTimes(1)
    })

    // trigger the second build
    for (const h of handlers.change) {
      h('software-engineer.yml')
    }
    await vi.waitFor(() => {
      expect(buildResumeFileSpy).toHaveBeenCalledTimes(3)
    })

    watcher.close()
  })

  it('should log layout failures and keep watching', async () => {
    const failure = new YAMLResumeError('LATEX_NOT_FOUND', {})
    buildResumeFileSpy.mockResolvedValueOnce({
      outputs: [],
      failures: [{ engine: 'latex', error: failure }],
    })

    const watcher = watchResumeFile(resumePath, {
      pdf: true,
      validate: true,
      logger,
    })

    await vi.waitFor(() => {
      expect(logger.error).toHaveBeenCalledWith(failure.message)
    })
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining(
        '1 layout(s) failed to build: latex. No layouts were written.'
      )
    )

    // the watcher survives the failure
    for (const h of handlers.change) {
      h('software-engineer.yml')
    }
    await vi.waitFor(() => {
      expect(buildResumeFileSpy).toHaveBeenCalledTimes(2)
    })

    watcher.close()
  })

  it('should log a thrown YAMLResumeError and keep watching', async () => {
    const error = new YAMLResumeError('INVALID_YAML', { error: 'boom' })
    buildResumeFileSpy.mockRejectedValueOnce(error)

    const watcher = watchResumeFile(resumePath, {
      pdf: true,
      validate: true,
      logger,
    })

    await vi.waitFor(() => {
      expect(logger.error).toHaveBeenCalledWith(error.message)
    })
    expect(logger.start).toHaveBeenCalledTimes(1)
    expect(chokidarWatchSpy).toHaveBeenCalledTimes(1)

    for (const h of handlers.change) {
      h('software-engineer.yml')
    }
    await vi.waitFor(() => {
      expect(buildResumeFileSpy).toHaveBeenCalledTimes(2)
    })

    watcher.close()
  })

  it('should log non-YAMLResumeError errors and keep watching', async () => {
    buildResumeFileSpy.mockRejectedValueOnce(new Error('boom'))

    const watcher = watchResumeFile(resumePath, {
      pdf: true,
      validate: true,
      logger,
    })

    await vi.waitFor(() => {
      expect(logger.error).toHaveBeenCalledWith('boom')
    })

    for (const h of handlers.add) {
      h('software-engineer.yml')
    }
    await vi.waitFor(() => {
      expect(buildResumeFileSpy).toHaveBeenCalledTimes(2)
    })

    watcher.close()
  })
})
