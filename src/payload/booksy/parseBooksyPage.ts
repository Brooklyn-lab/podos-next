export type BooksyReview = {
  booksyId: number
  reviewerName: string
  rating: number
  reviewDate: string
  reviewContent: string
  service: string | null
  isVerified: boolean
}

export type ParsedBooksyPage = {
  reviews: BooksyReview[]
  /** Reviews with a rating but no text. There is nothing to show on the site. */
  withoutText: number
  /** Reviews with missing or unexpected data. */
  invalid: number
}

type PlainObject = Record<string, unknown>

const NUXT_DATA_PATTERN = /<script\b[^>]*\bid="__NUXT_DATA__"[^>]*>([\s\S]*?)<\/script>/
const REACTIVE_WRAPPERS = new Set(['Reactive', 'ShallowReactive', 'Ref', 'ShallowRef'])
const MAX_WRAPPER_DEPTH = 5
const MIN_RATING = 1
const MAX_RATING = 5
const MAX_NAME_LENGTH = 100
const MAX_CONTENT_LENGTH = 5000
const MAX_SERVICE_LENGTH = 200
const ANONYMOUS_NAME = 'Anonymous'

const isPlainObject = (value: unknown): value is PlainObject =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/**
 * Nuxt stores page data as a flat JSON array where nested values are indexes into the same array.
 * Values are read one by one instead of rebuilding the whole tree, so unexpected or cyclic data is harmless.
 */
class NuxtPayload {
  constructor(private readonly values: unknown[]) {}

  resolve(reference: unknown): unknown {
    let current = reference

    for (let depth = 0; depth < MAX_WRAPPER_DEPTH; depth++) {
      if (typeof current !== 'number' || !Number.isInteger(current) || current < 0) return undefined

      const value = this.values[current]
      const isWrapper = Array.isArray(value) && typeof value[0] === 'string' && REACTIVE_WRAPPERS.has(value[0])
      if (!isWrapper) return value

      current = value[1]
    }

    return undefined
  }

  get(source: unknown, key: string): unknown {
    if (!isPlainObject(source) || !Object.hasOwn(source, key)) return undefined
    return this.resolve(source[key])
  }

  getText(source: unknown, key: string): string {
    const value = this.get(source, key)
    return typeof value === 'string' ? value.trim() : ''
  }

  getList(source: unknown, key: string): unknown[] {
    const value = this.get(source, key)
    return Array.isArray(value) ? value.map((item) => this.resolve(item)) : []
  }
}

function readPayload(html: string): NuxtPayload {
  const json = html.match(NUXT_DATA_PATTERN)?.[1]
  if (!json) throw new Error('Booksy page data not found. The page format may have changed')

  let values: unknown
  try {
    values = JSON.parse(json)
  } catch {
    throw new Error('Booksy page data is not valid JSON')
  }

  if (!Array.isArray(values)) throw new Error('Booksy page data has an unexpected format')
  return new NuxtPayload(values)
}

function parseDate(value: string): string | null {
  const day = value.match(/^\d{4}-\d{2}-\d{2}(?=T|$)/)?.[0]
  if (!day) return null

  const date = new Date(`${day}T00:00:00Z`)
  // Comparing back rejects impossible dates such as February 31
  if (Number.isNaN(date.getTime()) || !date.toISOString().startsWith(day)) return null

  // A full UTC value keeps the day the same regardless of the server time zone
  return date.toISOString()
}

function isValidRating(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= MIN_RATING && value <= MAX_RATING
}

function isValidId(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0
}

function parseReview(payload: NuxtPayload, source: unknown): BooksyReview | null {
  const booksyId = payload.get(source, 'id')
  const rating = payload.get(source, 'rank')
  const reviewDate = parseDate(payload.getText(source, 'created'))
  const reviewContent = payload.getText(source, 'review')

  if (!isValidId(booksyId) || !isValidRating(rating) || !reviewDate) return null
  if (reviewContent.length > MAX_CONTENT_LENGTH) return null

  const user = payload.get(source, 'user')
  const fullName = `${payload.getText(user, 'firstName')} ${payload.getText(user, 'lastName')}`.trim()
  const service = payload.getText(payload.getList(source, 'services')[0], 'name')

  return {
    booksyId,
    rating,
    reviewDate,
    reviewContent,
    reviewerName: fullName.slice(0, MAX_NAME_LENGTH) || ANONYMOUS_NAME,
    service: service.slice(0, MAX_SERVICE_LENGTH) || null,
    isVerified: payload.get(source, 'verified') === true,
  }
}

export function parseBooksyPage(html: string, businessId: number): ParsedBooksyPage {
  const payload = readPayload(html)
  const pageData = payload.get(payload.resolve(0), 'data')
  if (!isPlainObject(pageData)) throw new Error('Booksy page data has an unexpected format')

  // The page also contains data of other businesses, so only entries of ours are read
  const reviewKeys = Object.keys(pageData).filter(
    (key) => key === `business:${businessId}` || key.startsWith(`business-reviews:${businessId}:`)
  )
  const sources = reviewKeys.flatMap((key) => payload.getList(payload.get(pageData, key), 'reviews'))
  if (sources.length === 0) throw new Error('No reviews found on the Booksy page. The page format may have changed')

  const reviews = new Map<number, BooksyReview>()
  const withoutTextIds = new Set<number>()
  let invalid = 0

  for (const source of sources) {
    const review = parseReview(payload, source)

    if (!review) {
      invalid++
    } else if (!review.reviewContent) {
      withoutTextIds.add(review.booksyId)
    } else {
      reviews.set(review.booksyId, review)
    }
  }

  return { reviews: [...reviews.values()], withoutText: withoutTextIds.size, invalid }
}
