import type { Cefr, Lang, PlacementItem, Skill } from '../core/types'
import { CEFR, cefrIndex } from '../core/types'
import { PLACEMENT, YESNO } from '../content/placement'

export interface PlacementState {
  lang: Lang
  level: number                 // current CEFR index probed
  asked: { id: string; level: Cefr; skill: Skill; correct: boolean }[]
  done: boolean
}

export const MAX_ITEMS = 16

export function startPlacement(lang: Lang, selfLevel: Cefr = 'A2'): PlacementState {
  return { lang, level: Math.max(0, cefrIndex(selfLevel)), asked: [], done: false }
}

function stats(s: PlacementState, li: number) {
  const r = s.asked.filter((a) => cefrIndex(a.level) === li)
  const ok = r.filter((a) => a.correct).length
  return { n: r.length, ok, acc: r.length ? ok / r.length : 0 }
}
const passed = (s: PlacementState, li: number) => { const t = stats(s, li); return t.n >= 2 && t.acc >= 0.66 }
const failed = (s: PlacementState, li: number) => { const t = stats(s, li); return t.n - t.ok >= 2 && t.acc <= 0.5 }
const visited = (s: PlacementState, li: number) => s.asked.some((a) => cefrIndex(a.level) === li)

export function nextItem(s: PlacementState): PlacementItem | null {
  if (s.done) return null
  const pool = PLACEMENT[s.lang].filter((i) => cefrIndex(i.level) === s.level && !s.asked.some((a) => a.id === i.id))
  if (!pool.length) return null
  // prefer a skill not yet asked at this level (diversity)
  const askedSkills = new Set(s.asked.filter((a) => cefrIndex(a.level) === s.level).map((a) => a.skill))
  return pool.find((i) => !askedSkills.has(i.skill)) ?? pool[0]
}

/** Staircase: climb on ≥2/3, step down on ≤1/2, stop when bracketed. */
export function answer(s: PlacementState, item: PlacementItem, correct: boolean): PlacementState {
  const st: PlacementState = { ...s, asked: [...s.asked, { id: item.id, level: item.level, skill: item.skill, correct }] }
  const li = st.level
  const top = CEFR.length - 1
  const levelExhausted = !PLACEMENT[st.lang].some((i) => cefrIndex(i.level) === li && !st.asked.some((a) => a.id === i.id))

  if (passed(st, li)) {
    if (li === top || failed(st, li + 1)) st.done = true
    else st.level = li + 1
  } else if (failed(st, li)) {
    if (li === 0 || passed(st, li - 1)) st.done = true
    else st.level = li - 1
  } else if (levelExhausted) {
    // borderline result (e.g. 1 of 2): probe one level up once, otherwise stop
    if (li < top && !visited(st, li + 1)) st.level = li + 1
    else st.done = true
  }
  if (st.asked.length >= MAX_ITEMS) st.done = true
  return st
}

export interface PlacementResult {
  overall: Cefr
  confidence: number
  skills: Partial<Record<Skill, { level: Cefr; confidence: number; n: number }>>
}

export function result(s: PlacementState): PlacementResult {
  let best = -1
  for (let li = 0; li < CEFR.length; li++) if (passed(s, li)) best = li
  // a passed level above a failed one counts only if the lower one is not clearly failed
  const overallIdx = Math.max(0, best)
  const n = s.asked.length
  const consistency = (() => {
    // fraction of answers consistent with the estimate: correct at/below, wrong above
    let c = 0
    for (const a of s.asked) {
      const li = cefrIndex(a.level)
      if ((li <= overallIdx && a.correct) || (li > overallIdx && !a.correct)) c++
    }
    return n ? c / n : 0
  })()
  const confidence = Math.round(Math.min(1, n / 12) * consistency * 100) / 100

  const skills: PlacementResult['skills'] = {}
  const bySkill = new Map<Skill, PlacementState['asked']>()
  for (const a of s.asked) bySkill.set(a.skill, [...(bySkill.get(a.skill) ?? []), a])
  for (const [skill, rows] of bySkill) {
    const correctLevels = rows.filter((r) => r.correct).map((r) => cefrIndex(r.level))
    const wrongLevels = rows.filter((r) => !r.correct).map((r) => cefrIndex(r.level))
    let lvl = correctLevels.length ? Math.max(...correctLevels) : 0
    // a miss at or below the best correct level pulls the estimate down by one
    if (wrongLevels.some((w) => w <= lvl) && lvl > 0) lvl -= 1
    skills[skill] = { level: CEFR[lvl], confidence: Math.min(1, rows.length / 4), n: rows.length }
  }
  return { overall: CEFR[overallIdx], confidence, skills }
}

/** Yes/No vocabulary estimate with guessing correction (H − F) / (1 − F). */
export function yesNoEstimate(lang: Lang, yes: Set<string>) {
  const t = YESNO[lang]
  if (!t) return null
  const F = t.pseudo.filter((p) => yes.has(p)).length / t.pseudo.length
  let level: Cefr = 'PreA1'
  const bands = t.bands.map((b) => {
    const H = b.words.filter((w) => yes.has(w)).length / b.words.length
    const corrected = F >= 1 ? 0 : Math.max(0, (H - F) / (1 - F))
    return { level: b.level, H, corrected }
  })
  for (const b of bands) if (b.corrected >= 0.6) level = b.level
  return { level, falseAlarm: F, bands, reliable: F <= 0.34 }
}
