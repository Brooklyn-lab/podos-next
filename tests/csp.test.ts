import { describe, expect, it, vi } from 'vitest'

import { buildCsp } from '@/config/csp'

const parse = (csp: string) =>
  new Map(
    csp.split('; ').map((directive) => {
      const [name, ...sources] = directive.split(' ')
      return [name, sources] as const
    })
  )

const isAllowed = (sources: string[] = [], host: string) =>
  sources.some((source) => {
    const pattern = source.replace('https://', '')
    return pattern.startsWith('*.') ? host.endsWith(pattern.slice(1)) : pattern === host
  })

describe('buildCsp', () => {
  const csp = parse(buildCsp({ allowEval: false }))

  it.each([
    'region1.google-analytics.com',
    'www.google-analytics.com',
    'analytics.google.com',
    'www.googletagmanager.com',
  ])('allows analytics requests to %s', (host) => {
    expect(isAllowed(csp.get('connect-src'), host)).toBe(true)
  })

  it('does not allow requests to other hosts', () => {
    expect(isAllowed(csp.get('connect-src'), 'example.com')).toBe(false)
    expect(isAllowed(csp.get('connect-src'), 'google-analytics.com.example.com')).toBe(false)
  })

  it('allows eval only when asked', () => {
    expect(csp.get('script-src')).not.toContain("'unsafe-eval'")
    expect(parse(buildCsp({ allowEval: true })).get('script-src')).toContain("'unsafe-eval'")
  })

  it('keeps the protective directives', () => {
    expect(csp.get('object-src')).toEqual(["'none'"])
    expect(csp.get('base-uri')).toEqual(["'self'"])
    expect(csp.get('frame-ancestors')).toEqual(["'self'"])
    expect(csp.has('upgrade-insecure-requests')).toBe(true)
  })
})

describe('next.config headers', () => {
  it('sets the stricter policy for the site and allows eval only in the admin panel', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.resetModules()
    const { default: config } = await import('../next.config')
    const rules = (await config.headers?.()) ?? []
    const getCsp = (source: string) =>
      rules.find((rule) => rule.source === source)?.headers.find(({ key }) => key === 'Content-Security-Policy')?.value

    expect(getCsp('/:path*')).toBe(buildCsp({ allowEval: false }))
    expect(getCsp('/admin/:path*')).toBe(buildCsp({ allowEval: true }))
    expect(rules.findIndex(({ source }) => source === '/admin/:path*')).toBeGreaterThan(
      rules.findIndex(({ source }) => source === '/:path*')
    )
  })
})
