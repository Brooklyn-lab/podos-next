'use client'

import { usePathname } from 'next/navigation'
import { type Locale, i18n } from '@/config/i18n'
import plTranslations from '@/translations/pl/cookies.json'
import uaTranslations from '@/translations/ua/cookies.json'
import { setConsent } from '@/utils/consent'
import { useConsent } from '@/utils/useConsent'
import styles from './CookieConsent.module.scss'

const translations = {
  pl: plTranslations,
  ua: uaTranslations,
} as const

function getLocaleFromPath(pathname: string): Locale {
  const segment = pathname.split('/')[1]
  if (i18n.locales.includes(segment as Locale)) return segment as Locale
  return i18n.defaultLocale
}

export const CookieConsent = () => {
  const consent = useConsent()
  const pathname = usePathname()
  const locale = getLocaleFromPath(pathname)
  const t = translations[locale]

  if (consent !== null) return null

  return (
    <div className={styles.banner} role='dialog' aria-label='Cookie consent'>
      <p className={styles.message}>{t.message}</p>
      <div className={styles.actions}>
        <button className={styles.accept} onClick={() => setConsent('granted')} type='button'>
          {t.accept}
        </button>
        <button className={styles.reject} onClick={() => setConsent('denied')} type='button'>
          {t.reject}
        </button>
      </div>
    </div>
  )
}
