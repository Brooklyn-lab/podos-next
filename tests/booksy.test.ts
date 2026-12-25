import type { PayloadRequest } from 'payload'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { parseBooksyPage, type BooksyReview } from '@/payload/booksy/parseBooksyPage'
import { syncReviews, type ReviewStore } from '@/payload/booksy/syncReviews'
import { resyncAllReviews, syncBooksyReviews } from '@/payload/endpoints/syncBooksyReviews'

const BUSINESS_ID = 289895
const REVIEWS_KEY = `business-reviews:${BUSINESS_ID}:1:-created:::`

const rawReview = (overrides: Record<string, unknown> = {}) => ({
  id: 101,
  created: '2026-12-20T16:11',
  rank: 4,
  review: ' Polecam! ',
  verified: true,
  user: { firstName: 'Test', lastName: 'K…' },
  services: [{ name: 'Konsultacja' }],
  ...overrides,
})

/** Builds the flat Nuxt format: nested values are replaced with indexes. */
const toNuxtPayload = (root: unknown): unknown[] => {
  const values: unknown[] = []
  const add = (value: unknown): number => {
    const index = values.push(null) - 1
    if (Array.isArray(value)) values[index] = value.map(add)
    else if (value && typeof value === 'object')
      values[index] = Object.fromEntries(Object.entries(value).map(([key, item]) => [key, add(item)]))
    else values[index] = value
    return index
  }
  add(root)
  return values
}

const toHtml = (content: string) =>
  `<html><script type="application/json" data-ssr="true" id="__NUXT_DATA__">${content}</script></html>`
const page = (reviews: unknown[], key = REVIEWS_KEY) =>
  toHtml(JSON.stringify(toNuxtPayload({ data: { [key]: { reviews } } })))

describe('parseBooksyPage', () => {
  it('reads a review', () => {
    expect(parseBooksyPage(page([rawReview()]), BUSINESS_ID)).toEqual({
      reviews: [
        {
          booksyId: 101,
          reviewerName: 'Test K…',
          rating: 4,
          reviewDate: '2026-12-20T00:00:00.000Z',
          reviewContent: 'Polecam!',
          service: 'Konsultacja',
          isVerified: true,
        },
      ],
      withoutText: 0,
      invalid: 0,
    })
  })

  it('reads values inside reactive wrappers', () => {
    const values = [
      ['ShallowReactive', 1],
      { data: 2 },
      ['ShallowReactive', 3],
      { [`business:${BUSINESS_ID}`]: 4 },
      ['Reactive', 5],
      { reviews: 6 },
      [7],
      { id: 8, rank: 9, created: 10, review: 11 },
      7,
      5,
      '2026-01-02',
      'Super',
    ]

    expect(parseBooksyPage(toHtml(JSON.stringify(values)), BUSINESS_ID).reviews).toMatchObject([
      { booksyId: 7, rating: 5, reviewerName: 'Anonymous', service: null },
    ])
  })

  it.each([undefined, null, false, 'true', 1])('does not mark a review with verified=%s as verified', (verified) => {
    expect(parseBooksyPage(page([rawReview({ verified })]), BUSINESS_ID).reviews[0].isVerified).toBe(false)
  })

  it.each([
    ['missing rating', { rank: null }],
    ['zero rating', { rank: 0 }],
    ['rating above 5', { rank: 6 }],
    ['fractional rating', { rank: 4.5 }],
    ['text id', { id: '101' }],
    ['impossible date', { created: '2026-02-31T10:00' }],
    ['missing date', { created: null }],
    ['too long text', { review: 'a'.repeat(5001) }],
  ])('rejects a review with %s', (_name, overrides) => {
    expect(parseBooksyPage(page([rawReview(overrides)]), BUSINESS_ID)).toMatchObject({ reviews: [], invalid: 1 })
  })

  it('skips reviews without text and removes duplicates', () => {
    const result = parseBooksyPage(page([rawReview(), rawReview(), rawReview({ id: 102, review: '' })]), BUSINESS_ID)

    expect(result.reviews).toHaveLength(1)
    expect(result).toMatchObject({ withoutText: 1, invalid: 0 })
  })

  it('ignores reviews of other businesses', () => {
    expect(() => parseBooksyPage(page([rawReview()], 'business-reviews:999:1'), BUSINESS_ID)).toThrow('No reviews')
  })

  it.each([
    ['no data', '<html></html>', 'not found'],
    ['code instead of JSON', toHtml('(function(){globalThis.executed=true;return []})()'), 'not valid JSON'],
    ['an object root', toHtml('{}'), 'unexpected format'],
    ['an empty list', toHtml('[]'), 'unexpected format'],
    ['a wrapper that points to itself', toHtml('[["Reactive",0]]'), 'unexpected format'],
    ['references outside the list', toHtml('[{"data":99}]'), 'unexpected format'],
  ])('throws a clear error for %s', (_name, html, message) => {
    expect(() => parseBooksyPage(html, BUSINESS_ID)).toThrow(message)
    expect(globalThis).not.toHaveProperty('executed')
  })
})

const review = (booksyId: number): BooksyReview => ({
  booksyId,
  reviewerName: 'Test K…',
  rating: 5,
  reviewDate: '2026-12-20T00:00:00.000Z',
  reviewContent: 'Super',
  service: null,
  isVerified: true,
})

const createStore = (savedIds: number[] = []) => {
  const saved = new Map(savedIds.map((id) => [id, { id: `doc-${id}`, content: 'old' }]))
  const store: ReviewStore = {
    findExisting: async (ids) =>
      new Map(ids.flatMap((id) => (saved.has(id) ? [[id, saved.get(id)!.id] as const] : []))),
    create: async (item) => {
      if (saved.has(item.booksyId)) throw new Error('duplicate')
      saved.set(item.booksyId, { id: `doc-${item.booksyId}`, content: item.reviewContent })
    },
    update: async (id, item) => {
      saved.set(item.booksyId, { id: String(id), content: item.reviewContent })
    },
  }
  return { store, saved }
}

describe('syncReviews', () => {
  it('creates no duplicates when it runs twice', async () => {
    const { store, saved } = createStore()
    const options = { updateExisting: false }

    expect(await syncReviews([review(1), review(2)], store, options)).toMatchObject({ created: 2, skipped: 0 })
    expect(await syncReviews([review(1), review(2)], store, options)).toMatchObject({ created: 0, skipped: 2 })
    expect(saved.size).toBe(2)
  })

  it('leaves saved reviews untouched by default', async () => {
    const { store, saved } = createStore([1])
    await syncReviews([review(1)], store, { updateExisting: false })

    expect(saved.get(1)?.content).toBe('old')
  })

  it('updates matching reviews and keeps the ones that are not on the page', async () => {
    const { store, saved } = createStore([1, 50])

    expect(await syncReviews([review(1), review(2)], store, { updateExisting: true })).toMatchObject({
      created: 1,
      updated: 1,
    })
    expect(saved.get(1)?.content).toBe('Super')
    expect(saved.has(50)).toBe(true)
  })

  it('continues after a failed save', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { store, saved } = createStore()
    const create = vi.fn(store.create).mockRejectedValueOnce(new Error('database'))
    const result = await syncReviews([review(1), review(2)], { ...store, create }, { updateExisting: false })

    expect(result).toMatchObject({ created: 1, failed: 1 })
    expect(saved.has(2)).toBe(true)
  })
})

describe('sync endpoints', () => {
  const payload = { find: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() }
  const fetchMock = vi.fn()
  const request = (user: unknown) => ({ user, payload }) as unknown as PayloadRequest

  beforeEach(() => {
    Object.values(payload).forEach((mock) => mock.mockReset())
    payload.find.mockResolvedValue({ docs: [{ id: 1, booksyId: 101 }] })
    fetchMock.mockReset().mockImplementation(async () => new Response(page([rawReview(), rawReview({ id: 102 })])))
    vi.stubGlobal('fetch', fetchMock)
  })

  it.each([syncBooksyReviews, resyncAllReviews])('rejects anonymous requests', async (handler) => {
    expect((await handler(request(null))).status).toBe(401)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('saves only new reviews', async () => {
    const response = await syncBooksyReviews(request({ id: 1 }))

    expect(await response.json()).toMatchObject({ success: true, created: 1, skipped: 1 })
    expect(payload.create).toHaveBeenCalledWith({
      collection: 'reviews',
      data: expect.objectContaining({ booksyId: 102, source: 'booksy' }),
    })
    expect(payload.update).not.toHaveBeenCalled()
  })

  it('updates saved reviews on resync without deleting any', async () => {
    const response = await resyncAllReviews(request({ id: 1 }))

    expect(await response.json()).toMatchObject({ created: 1, updated: 1 })
    expect(payload.delete).not.toHaveBeenCalled()
  })

  it('changes nothing when Booksy fails', async () => {
    fetchMock.mockResolvedValue(new Response('', { status: 503 }))
    const response = await syncBooksyReviews(request({ id: 1 }))

    expect(response.status).toBe(500)
    expect(await response.json()).toEqual({ error: 'Booksy returned 503' })
    expect(payload.create).not.toHaveBeenCalled()
  })
})
