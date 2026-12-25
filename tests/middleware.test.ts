import { NextRequest } from 'next/server'
import { describe, expect, it } from 'vitest'

import { middleware } from '../middleware'

const run = (path: string) => middleware(new NextRequest(`https://example.com${path}`))

describe('locale middleware', () => {
  it.each([
    ['/', '/pl'],
    ['/contact', '/pl/contact'],
    ['/plain', '/pl/plain'],
  ])('redirects %s to %s', (from, to) => {
    const response = run(from)

    expect(response.status).toBe(301)
    expect(response.headers.get('location')).toBe(`https://example.com${to}`)
  })

  it.each(['/pl', '/ua', '/ua/page', '/admin', '/api/reviews'])('does not redirect %s', (path) => {
    expect(run(path).headers.get('location')).toBeNull()
  })
})
