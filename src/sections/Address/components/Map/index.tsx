'use client'

import { useState } from 'react'

import { analytics } from '@/utils/analytics'
import styles from './Map.module.scss'

export type MapLabels = {
  title: string
  show: string
  open: string
  notice: string
}

type MapProps = {
  mapUrl: string
  mapLinkUrl: string
  labels: MapLabels
}

// The button disappears after the click, so keyboard focus moves to the map that replaces it
const focusMap = (element: HTMLIFrameElement | null) => element?.focus({ preventScroll: true })

export const Map = ({ mapUrl, mapLinkUrl, labels }: MapProps) => {
  const [isShown, setIsShown] = useState(false)

  if (!mapUrl) return null

  if (isShown) {
    return (
      <iframe
        ref={focusMap}
        src={mapUrl}
        className={styles.map}
        allowFullScreen
        referrerPolicy='no-referrer-when-downgrade'
        title={labels.title}
      />
    )
  }

  return (
    <div className={styles.placeholder}>
      <svg className={styles.icon} width='32' height='32' aria-hidden='true'>
        <use href='/images/icons.svg#pin' />
      </svg>
      <button className={styles.button} type='button' onClick={() => setIsShown(true)}>
        {labels.show}
      </button>
      {mapLinkUrl && (
        <a
          className={styles.link}
          href={mapLinkUrl}
          target='_blank'
          rel='noopener noreferrer'
          onClick={() => analytics.trackSocialClick('google_maps', mapLinkUrl)}
        >
          {labels.open}
        </a>
      )}
      <p className={styles.notice}>{labels.notice}</p>
    </div>
  )
}
