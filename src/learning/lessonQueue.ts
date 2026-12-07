import { getSetting, setSetting } from '../core/db'
import type { Cefr, Lang } from '../core/types'
import { CURRICULA } from '../content'
import { aiAvailable } from '../ai/client'
import { lessonPart, PARTS, readyLessons } from './lessons'

/**
 * Prepares lessons in advance, one at a time, while the app is open.
 * The queue is stored in settings, so it resumes after the app is reopened.
 */
export interface QueueItem { topicId: string; part: number; tries?: number }
export interface QueueState { items: QueueItem[]; total: number; done: number; failed: number; running: boolean; label: string; error?: string }

const KEY = 'lessonQueue'
const EMPTY: QueueState = { items: [], total: 0, done: 0, failed: 0, running: false, label: '' }

/** Rough per-lesson figures for the UI: ~2.5k input + ~7k output tokens on Gemini Flash-Lite. */
export const LESSON_COST_USD = 0.012
export const LESSON_SECONDS = 35

export const getQueue = () => getSetting<QueueState>(KEY, EMPTY)
const saveQueue = (q: QueueState) => setSetting(KEY, q)

let loop: Promise<void> | null = null
let stopRequested = false

/** Lessons of a level (or of the whole course) that are not ready yet. */
export async function missingLessons(lang: Lang, level?: Cefr): Promise<QueueItem[]> {
  const ready = await readyLessons(lang)
  const out: QueueItem[] = []
  for (const t of CURRICULA[lang].topics) {
    if (level && t.level !== level) continue
    for (let n = 1; n <= PARTS; n++) if (!ready.get(t.id)?.has(n)) out.push({ topicId: t.id, part: n })
  }
  // lesson 1 of every topic first, then lesson 2: the course becomes usable sooner
  return out.sort((a, b) => a.part - b.part)
}

export async function enqueue(items: QueueItem[], label: string) {
  const q = await getQueue()
  const known = new Set(q.items.map((i) => `${i.topicId}|${i.part}`))
  const add = items.filter((i) => !known.has(`${i.topicId}|${i.part}`))
  const fresh = !q.items.length
  await saveQueue({ ...q, items: [...q.items, ...add], total: (fresh ? 0 : q.total) + add.length, done: fresh ? 0 : q.done, failed: fresh ? 0 : q.failed, label, error: undefined, running: true })
  startQueue()
}

export async function stopQueue() {
  stopRequested = true
  const q = await getQueue()
  await saveQueue({ ...q, running: false })
}

export async function clearQueue() {
  stopRequested = true
  await saveQueue(EMPTY)
}

/** Continue a stopped queue (user action). */
export async function continueQueue() {
  const q = await getQueue()
  await saveQueue({ ...q, running: true, error: undefined })
  startQueue()
}

/** Resume a queue left running in a previous visit. */
export async function resumeQueue() {
  const q = await getQueue()
  if (q.running && q.items.length && (await aiAvailable())) startQueue()
}

export function startQueue() {
  stopRequested = false
  if (loop) return
  loop = run().finally(() => { loop = null })
}

async function run() {
  let failsInRow = 0
  for (;;) {
    if (stopRequested) return
    const q = await getQueue()
    if (!q.running || !q.items.length) { if (!q.items.length) await saveQueue({ ...q, running: false }); return }
    const item = q.items[0]
    try {
      await lessonPart(item.topicId, item.part, true)
      failsInRow = 0
      const cur = await getQueue()
      await saveQueue({ ...cur, items: cur.items.filter((i) => !(i.topicId === item.topicId && i.part === item.part)), done: cur.done + 1, error: undefined })
    } catch (e) {
      failsInRow++
      const msg = (e as Error).message
      if (failsInRow >= 3) {
        const cur = await getQueue()
        await saveQueue({ ...cur, running: false, error: `Подготовка остановлена: ${msg}` })
        return
      }
      // move the failed lesson to the end (give up on it after 3 tries) and wait a little: the model may be overloaded
      const cur = await getQueue()
      const tries = (item.tries ?? 0) + 1
      const others = cur.items.filter((i) => !(i.topicId === item.topicId && i.part === item.part))
      await saveQueue({ ...cur, items: tries >= 3 ? others : [...others, { ...item, tries }], failed: cur.failed + (tries >= 3 ? 1 : 0), error: msg })
      await new Promise((r) => setTimeout(r, 8000 * failsInRow))
    }
  }
}
