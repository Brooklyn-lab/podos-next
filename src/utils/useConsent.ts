import { useSyncExternalStore } from 'react'

import { getConsent, subscribeToConsent, type Consent } from '@/utils/consent'

const getServerConsent = () => undefined

/** Returns undefined during server rendering and hydration, when the cookie is not known yet. */
export function useConsent(): Consent | null | undefined {
  return useSyncExternalStore<Consent | null | undefined>(subscribeToConsent, getConsent, getServerConsent)
}
