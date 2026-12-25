import type { PayloadHandler, PayloadRequest } from 'payload'

import { parseBooksyPage, type ParsedBooksyPage } from '../booksy/parseBooksyPage.ts'
import { syncReviews, type ReviewStore, type SyncResult } from '../booksy/syncReviews.ts'

const BOOKSY_BUSINESS_ID = 289895
const BOOKSY_URL = `https://booksy.com/pl-pl/${BOOKSY_BUSINESS_ID}_podos_podologia_13750_wroclaw`
const FETCH_TIMEOUT_MS = 15000

type ReviewDoc = { id: number | string; booksyId?: number | null }

/** Booksy renders only its latest reviews on the server and ignores page parameters, so one request is enough. */
async function fetchBooksyPage(): Promise<ParsedBooksyPage> {
  const res = await fetch(BOOKSY_URL, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
      Accept: 'text/html',
    },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  })

  if (!res.ok) throw new Error(`Booksy returned ${res.status}`)
  return parseBooksyPage(await res.text(), BOOKSY_BUSINESS_ID)
}

function createReviewStore(req: PayloadRequest): ReviewStore {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- 'reviews' collection not in generated Payload types yet
  const payload = req.payload as any

  return {
    findExisting: async (booksyIds) => {
      const { docs } = (await payload.find({
        collection: 'reviews',
        where: { booksyId: { in: booksyIds } },
        pagination: false,
        depth: 0,
      })) as { docs: ReviewDoc[] }

      return new Map(docs.flatMap((doc) => (doc.booksyId ? [[doc.booksyId, doc.id] as const] : [])))
    },
    create: async (review) => {
      await payload.create({ collection: 'reviews', data: { ...review, source: 'booksy' } })
    },
    update: async (id, review) => {
      await payload.update({ collection: 'reviews', id, data: { ...review, source: 'booksy' } })
    },
  }
}

function formatMessage(result: SyncResult, page: ParsedBooksyPage): string {
  const parts = [`${result.created} new`]
  if (result.updated) parts.push(`${result.updated} updated`)
  if (result.skipped) parts.push(`${result.skipped} already saved`)
  if (page.withoutText) parts.push(`${page.withoutText} without text`)
  if (page.invalid) parts.push(`${page.invalid} invalid`)
  if (result.failed) parts.push(`${result.failed} failed to save`)

  return `Latest Booksy reviews: ${parts.join(', ')}`
}

const createSyncHandler =
  (updateExisting: boolean): PayloadHandler =>
  async (req) => {
    if (!req.user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 })
    }

    try {
      const page = await fetchBooksyPage()
      const result = await syncReviews(page.reviews, createReviewStore(req), { updateExisting })
      const message = formatMessage(result, page)

      if (result.failed > 0) {
        return Response.json({ error: message, ...result }, { status: 500 })
      }

      return Response.json({ success: true, message, ...result })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error'
      return Response.json({ error: message }, { status: 500 })
    }
  }

/** Adds new reviews and leaves saved ones untouched. */
export const syncBooksyReviews = createSyncHandler(false)

/** Adds new reviews and refreshes saved ones with the current Booksy data. */
export const resyncAllReviews = createSyncHandler(true)
