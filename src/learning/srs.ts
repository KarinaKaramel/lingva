import { createEmptyCard, fsrs, Rating, type Card, type Grade as FsrsGrade } from 'ts-fsrs'
import { db, getSetting, now, uid, type ReviewLogRow, type StoredCard } from '../core/db'
import type { Lang } from '../core/types'

export const scheduler = fsrs({ request_retention: 0.9, maximum_interval: 3650, enable_fuzz: true })
export { Rating }

export type CardMode = StoredCard['mode']
export const MODE_LABEL: Record<CardMode, string> = {
  recognize: 'Узнавание', recall: 'Воспроизведение', listen: 'На слух', spell: 'Написание', context: 'В контексте',
}

/** Revive dates after IndexedDB / JSON round-trips. */
export function reviveCard(c: Card): Card {
  return { ...c, due: new Date(c.due), last_review: c.last_review ? new Date(c.last_review) : undefined }
}

export async function addCardsForWord(lang: Lang, wordId: string, senseIds: string[], modes: CardMode[] = ['recognize', 'recall', 'listen', 'context']) {
  const existing = await db.cards.where('wordId').equals(wordId).toArray()
  const rows: StoredCard[] = []
  for (const senseId of senseIds)
    for (const mode of modes) {
      if (existing.some((c) => c.senseId === senseId && c.mode === mode && !c.deleted)) continue
      const card = createEmptyCard(new Date())
      rows.push({ id: uid(), lang, wordId, senseId, mode, fsrs: card, due: card.due.getTime(), updatedAt: now() })
    }
  if (rows.length) await db.cards.bulkPut(rows)
  return rows.length
}

/** Map an answer outcome to an FSRS rating. */
export function ratingFrom(score: number, hint: boolean, ms: number, typed: boolean): FsrsGrade {
  if (score < 0.5) return Rating.Again
  if (score < 1 || hint) return Rating.Hard
  const fast = typed ? ms < 6000 : ms < 3500
  return fast ? Rating.Easy : Rating.Good
}

export async function reviewCard(card: StoredCard, rating: FsrsGrade, ms: number, hint: boolean) {
  const t = new Date()
  const res = scheduler.next(reviveCard(card.fsrs), t, rating)
  const updated: StoredCard = { ...card, fsrs: res.card, due: res.card.due.getTime(), updatedAt: now() }
  await db.transaction('rw', db.cards, db.reviewLogs, async () => {
    await db.cards.put(updated)
    await db.reviewLogs.put({ id: uid(), lang: card.lang, cardId: card.id, rating, ms, hint, at: t.getTime(), mode: card.mode, updatedAt: now() })
  })
  return updated
}

export function retrievability(card: StoredCard, at = new Date()): number {
  const c = reviveCard(card.fsrs)
  if (!c.last_review) return 0
  return scheduler.get_retrievability(c, at, false) as number
}

export async function dueCards(lang: Lang, limit = 200) {
  const t = now()
  const rows = await db.cards.where('[lang+due]').between([lang, 0], [lang, t]).limit(limit * 2).toArray()
  return rows.filter((c) => !c.deleted).slice(0, limit)
}

export const isLearned = (c: StoredCard) => c.fsrs.state === 2 /* Review */

/**
 * What "Повторить сегодняшнее" will actually show: reviews that are due (already studied cards)
 * plus new cards up to the daily limit. New cards are not "overdue" — they are introduced gradually.
 */
export async function todayQueue(lang: Lang, cards?: StoredCard[], logs?: ReviewLogRow[]) {
  const t = now()
  const all = cards ?? (await db.cards.where('lang').equals(lang).filter((c) => !c.deleted).toArray())
  const lg = logs ?? (await db.reviewLogs.where('lang').equals(lang).toArray())
  const minutes = (await getSetting('minutesPerDay', 45)) as number
  const nLangs = (await db.profiles.filter((p) => p.active && !p.deleted).count()) || 1
  const newLimit = effectiveNewPerDay((await getSetting('newPerDay', 15)) as number, minutes, nLangs)
  const dayStart = new Date(); dayStart.setHours(0, 0, 0, 0)
  const before = new Set(lg.filter((l) => l.at < dayStart.getTime()).map((l) => l.cardId))
  const introducedToday = new Set(lg.filter((l) => l.at >= dayStart.getTime() && !before.has(l.cardId)).map((l) => l.cardId)).size
  const reviews = all.filter((c) => c.fsrs.state !== 0 && c.due <= t)
  const newCards = all.filter((c) => c.fsrs.state === 0)
  const freshCount = Math.min(newCards.length, Math.max(0, newLimit - introducedToday))
  return { reviews, newCards, freshCount, total: reviews.length + freshCount }
}

/**
 * New cards a day per language that fit the daily time: about a third of the day goes to flashcards,
 * and in the long run each new card costs ~45 s (first study + follow-up reviews). Never above the user's limit.
 */
export function effectiveNewPerDay(newPerDay: number, minutesPerDay: number, nLangs: number) {
  return Math.min(newPerDay, Math.max(3, Math.floor((minutesPerDay * 0.35 * 60) / 45 / Math.max(1, nLangs))))
}
