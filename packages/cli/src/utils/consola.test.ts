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

import consola from 'consola'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cliLogger, setVerboseLog } from './consola'

describe(cliLogger, () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('should delegate logs and emit badge-free errors and warnings', () => {
    const start = vi.spyOn(consola, 'start').mockImplementation(vi.fn())
    const success = vi.spyOn(consola, 'success').mockImplementation(vi.fn())
    const debug = vi.spyOn(consola, 'debug').mockImplementation(vi.fn())
    const info = vi.spyOn(consola, 'info').mockImplementation(vi.fn())
    const log = vi.spyOn(consola, 'log').mockImplementation(vi.fn())
    const warn = vi.spyOn(consola, 'warn').mockImplementation(vi.fn())
    const error = vi.spyOn(consola, 'error').mockImplementation(vi.fn())

    cliLogger.start('start')
    cliLogger.success('success')
    cliLogger.debug('debug')
    cliLogger.info('info')
    cliLogger.log('log')
    cliLogger.warn('warn')
    cliLogger.error('error')

    expect(start).toHaveBeenCalledWith('start')
    expect(success).toHaveBeenCalledWith('success')
    expect(debug).toHaveBeenCalledWith('debug')
    expect(info).toHaveBeenCalledWith('info')
    expect(log).toHaveBeenCalledWith('log')
    expect(warn).toHaveBeenCalledWith({ badge: false, message: 'warn' })
    expect(error).toHaveBeenCalledWith({ badge: false, message: 'error' })
  })
})

describe('setVerbose', () => {
  it('should set the verbose mode', () => {
    setVerboseLog(true)

    expect(consola.level).toBe(4)
  })

  it('should set the verbose mode', () => {
    setVerboseLog(false)

    expect(consola.level).toBe(3)
  })
})
