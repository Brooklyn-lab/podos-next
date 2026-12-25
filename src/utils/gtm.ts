const GTM_SCRIPT_ID = 'gtm-script'

/** Loads Google Tag Manager once. Call it only after the visitor has accepted cookies. */
export function loadGtm(gtmId: string) {
  if (document.getElementById(GTM_SCRIPT_ID)) return

  window.dataLayer = window.dataLayer || []
  window.gtag = function gtag() {
    // Google requires the original `arguments` object here, an array is ignored
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer.push(arguments)
  }

  // Must be in the queue before the container starts
  window.gtag('consent', 'default', {
    analytics_storage: 'granted',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
  })
  window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' })

  const script = document.createElement('script')
  script.id = GTM_SCRIPT_ID
  script.async = true
  script.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(gtmId)}`
  document.head.appendChild(script)
}
