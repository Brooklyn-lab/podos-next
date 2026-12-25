'use client'

import { useEffect } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'

import { trackEvent } from '@/utils/analytics'
import { loadGtm } from '@/utils/gtm'
import { useConsent } from '@/utils/useConsent'

type GoogleAnalyticsProps = {
  gtmId: string
}

export const GoogleAnalytics = ({ gtmId }: GoogleAnalyticsProps) => {
  const isGranted = useConsent() === 'granted'
  const pathname = usePathname()
  const query = useSearchParams().toString()

  useEffect(() => {
    if (!isGranted) return

    // Safe to repeat: GTM must be set up before the first event
    loadGtm(gtmId)
    trackEvent('page_view', {
      page_location: query ? `${pathname}?${query}` : pathname,
      page_title: document.title,
    })
  }, [isGranted, gtmId, pathname, query])

  return null
}
