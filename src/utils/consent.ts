export type Consent = 'granted' | 'denied'

const COOKIE_NAME = 'cookie_consent'
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365

const listeners = new Set<() => void>()

/** Returns null when the visitor has not answered the cookie banner yet. */
export function getConsent(): Consent | null {
  if (typeof document === 'undefined') return null

  const value = document.cookie.match(new RegExp(`(?:^|; )${COOKIE_NAME}=([^;]*)`))?.[1]
  return value === 'granted' || value === 'denied' ? value : null
}

export function setConsent(value: Consent) {
  document.cookie = `${COOKIE_NAME}=${value};path=/;max-age=${COOKIE_MAX_AGE};SameSite=Lax`
  listeners.forEach((listener) => listener())
}

export function subscribeToConsent(listener: () => void) {
  listeners.add(listener)

  return () => {
    listeners.delete(listener)
  }
}
