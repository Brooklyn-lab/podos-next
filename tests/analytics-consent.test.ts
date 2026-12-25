import { beforeEach, describe, expect, it, vi } from 'vitest'

import { analytics } from '@/utils/analytics'
import { getConsent, setConsent, subscribeToConsent } from '@/utils/consent'
import { loadGtm } from '@/utils/gtm'

type FakeScript = { id: string; src: string; async: boolean }

const createDocument = (initialCookie = '') => {
  const scripts: FakeScript[] = []
  let cookie = initialCookie

  return {
    scripts,
    get cookie() {
      return cookie
    },
    set cookie(value: string) {
      cookie = value.split(';')[0]
    },
    createElement: () => ({ id: '', src: '', async: false }),
    getElementById: (id: string) => scripts.find((script) => script.id === id) ?? null,
    head: { appendChild: (script: FakeScript) => scripts.push(script) },
  }
}

const setup = (cookie?: string) => {
  const fakeDocument = createDocument(cookie)
  const fakeWindow: { dataLayer?: unknown[] } = {}
  vi.stubGlobal('document', fakeDocument)
  vi.stubGlobal('window', fakeWindow)
  return { fakeDocument, fakeWindow }
}

describe('consent', () => {
  it.each([
    ['', null],
    ['cookie_consent=granted', 'granted'],
    ['other=1; cookie_consent=denied', 'denied'],
    ['cookie_consent=yes', null],
    ['my_cookie_consent=granted', null],
  ])('reads "%s" as %s', (cookie, expected) => {
    setup(cookie)
    expect(getConsent()).toBe(expected)
  })

  it('saves the choice and notifies subscribers until they unsubscribe', () => {
    setup()
    const listener = vi.fn()
    const unsubscribe = subscribeToConsent(listener)

    setConsent('granted')
    expect(getConsent()).toBe('granted')

    unsubscribe()
    setConsent('denied')
    expect(getConsent()).toBe('denied')
    expect(listener).toHaveBeenCalledTimes(1)
  })
})

describe('trackEvent', () => {
  it.each(['', 'cookie_consent=denied'])('drops events with cookie "%s"', (cookie) => {
    const { fakeWindow } = setup(cookie)
    analytics.trackContactClick('phone', '+48000000000')

    expect(fakeWindow.dataLayer).toBeUndefined()
  })

  it('sends only the events that happen after consent', () => {
    const { fakeWindow } = setup()
    analytics.trackContactClick('phone', '+48000000000')
    setConsent('granted')
    analytics.trackFormSubmission('contact_form', true)

    expect(fakeWindow.dataLayer).toEqual([expect.objectContaining({ event: 'form_submit' })])
  })
})

describe('loadGtm', () => {
  let page: ReturnType<typeof setup>

  beforeEach(() => {
    page = setup('cookie_consent=granted')
    loadGtm('GTM-TEST')
  })

  it('allows analytics and keeps advertising denied before the container starts', () => {
    const [consent, start] = page.fakeWindow.dataLayer as [IArguments, Record<string, unknown>]

    expect(Object.prototype.toString.call(consent)).toBe('[object Arguments]')
    expect([...consent]).toEqual([
      'consent',
      'default',
      { analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' },
    ])
    expect(start.event).toBe('gtm.js')
  })

  it('adds the script only once', () => {
    loadGtm('GTM-TEST')

    expect(page.fakeDocument.scripts).toHaveLength(1)
    expect(page.fakeDocument.scripts[0].src).toBe('https://www.googletagmanager.com/gtm.js?id=GTM-TEST')
    expect(page.fakeWindow.dataLayer).toHaveLength(2)
  })
})
