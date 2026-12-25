import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { Map } from '@/sections/Address/components/Map'
import pl from '@/translations/pl/address.json'
import ua from '@/translations/ua/address.json'

const EMBED_URL = 'https://www.google.com/maps/embed?pb=test'
const LINK_URL = 'https://www.google.com/maps/place/test'

const render = (props: { mapUrl?: string; mapLinkUrl?: string } = {}) =>
  renderToStaticMarkup(createElement(Map, { mapUrl: EMBED_URL, mapLinkUrl: LINK_URL, labels: pl.map, ...props }))

describe('Map', () => {
  it('does not load anything from Google before the visitor asks for the map', () => {
    const html = render()

    expect(html).not.toContain('<iframe')
    expect(html).not.toContain(EMBED_URL)
  })

  it('offers a button and a link that works without JavaScript', () => {
    const html = render()

    expect(html).toMatch(new RegExp(`<button[^>]*>${pl.map.show}</button>`))
    expect(html).toContain(`href="${LINK_URL}"`)
  })

  it('skips the link or the whole block when the address is not set', () => {
    expect(render({ mapLinkUrl: '' })).not.toContain('<a')
    expect(render({ mapUrl: '' })).toBe('')
  })

  it('has the same labels in both languages', () => {
    expect(Object.keys(ua.map)).toEqual(Object.keys(pl.map))
  })
})
