type CspOptions = {
  /** Lets scripts run code from strings. Needed by the admin panel and by React in development. */
  allowEval: boolean
}

const GOOGLE_TAG_MANAGER = 'https://www.googletagmanager.com'

// GA4 picks a regional host such as region1.google-analytics.com, so subdomains must be allowed.
// Source: https://developers.google.com/tag-platform/security/guides/csp
const GOOGLE_ANALYTICS_CONNECT = [GOOGLE_TAG_MANAGER, 'https://*.google-analytics.com', 'https://*.google.com']

export function buildCsp({ allowEval }: CspOptions): string {
  const directives: Record<string, string[]> = {
    'default-src': ["'self'"],
    'script-src': [
      "'self'",
      "'unsafe-inline'",
      ...(allowEval ? ["'unsafe-eval'"] : []),
      GOOGLE_TAG_MANAGER,
      'https://www.google-analytics.com',
    ],
    'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
    'img-src': ["'self'", 'data:', 'https:', 'blob:'],
    'font-src': ["'self'", 'data:', 'https://fonts.gstatic.com'],
    'connect-src': ["'self'", ...GOOGLE_ANALYTICS_CONNECT],
    'frame-src': ["'self'", GOOGLE_TAG_MANAGER, 'https://www.google.com', 'https://maps.google.com'],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
    'frame-ancestors': ["'self'"],
    'upgrade-insecure-requests': [],
  }

  return Object.entries(directives)
    .map(([name, sources]) => [name, ...sources].join(' '))
    .join('; ')
}
