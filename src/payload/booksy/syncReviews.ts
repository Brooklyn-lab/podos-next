import type { BooksyReview } from './parseBooksyPage.ts'

export type ReviewStore = {
  /** Returns document ids by Booksy id for the reviews that are already saved. */
  findExisting: (booksyIds: number[]) => Promise<Map<number, number | string>>
  create: (review: BooksyReview) => Promise<void>
  update: (id: number | string, review: BooksyReview) => Promise<void>
}

export type SyncResult = {
  created: number
  updated: number
  skipped: number
  failed: number
}

type SyncOptions = {
  updateExisting: boolean
}

/** Saves reviews one by one. Never deletes, because Booksy only exposes its latest reviews. */
export async function syncReviews(
  reviews: BooksyReview[],
  store: ReviewStore,
  { updateExisting }: SyncOptions
): Promise<SyncResult> {
  const existing = await store.findExisting(reviews.map((review) => review.booksyId))
  const result: SyncResult = { created: 0, updated: 0, skipped: 0, failed: 0 }

  for (const review of reviews) {
    const existingId = existing.get(review.booksyId)

    try {
      if (existingId === undefined) {
        await store.create(review)
        result.created++
      } else if (updateExisting) {
        await store.update(existingId, review)
        result.updated++
      } else {
        result.skipped++
      }
    } catch (error) {
      console.error(`Failed to save Booksy review ${review.booksyId}:`, error instanceof Error ? error.message : error)
      result.failed++
    }
  }

  return result
}
