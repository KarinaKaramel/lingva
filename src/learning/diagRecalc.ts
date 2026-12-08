import { db, getSetting, now, setSetting } from '../core/db'
import type { Skill } from '../core/types'
import { computeDiagnosis, type DState } from './diagnosis'

const FLAG = 'diagRecalc:v2-skipped-as-zero'

/** One-time: re-score finished diagnostics with the rule «a skipped section counts as 0» and update profiles. */
export async function recalcDiagnosticsOnce() {
  if (await getSetting(FLAG, false)) return
  const all = await db.diagnostics.filter((d) => d.finished && !d.deleted && !!d.state).toArray()
  const latest = new Map<string, (typeof all)[number]>()
  for (const d of all) {
    const r = computeDiagnosis(d.lang, d.state as DState, d.sectionsDone)
    await db.diagnostics.put({ ...d, overall: r.overall, confidence: r.confidence, skills: r.skills, untested: r.untested, strengths: r.strengths, weaknesses: r.weaknesses, updatedAt: now() })
    if (!latest.has(d.lang) || latest.get(d.lang)!.at < d.at) latest.set(d.lang, d)
  }
  for (const d of latest.values()) {
    const r = computeDiagnosis(d.lang, d.state as DState, d.sectionsDone)
    const p = await db.profiles.get(d.lang)
    if (!p) continue
    const skills = { ...p.skills }
    for (const [k, v] of Object.entries(r.skills)) skills[k as Skill] = { level: v!.level, confidence: v!.confidence, tested: v!.n > 0, at: now() }
    await db.profiles.put({ ...p, overall: r.overall, levelSource: 'diagnostic', skills, updatedAt: now() })
  }
  await setSetting(FLAG, true)
}

/** The level chosen at onboarding is the working level until a diagnostic measures it (older profiles kept it aside). */
export async function applySelfLevel() {
  const all = await db.profiles.toArray()
  for (const p of all) if (!p.overall && p.selfLevel) await db.profiles.put({ ...p, overall: p.selfLevel, levelSource: 'self', updatedAt: now() })
}

/** Lessons passed before topics were credited by the course: give their topics the credit now (idempotent). */
export async function creditPassedCourseLessons() {
  const { courseLessonById } = await import('../content/course')
  const { recordCourseLessonPass } = await import('./progress')
  const done = await db.lessonStates.filter((s) => s.status === 'done' && !s.deleted).toArray()
  for (const st of done) {
    const l = courseLessonById(st.lessonId)
    if (!l) continue
    const known = await Promise.all(l.covers.map(async (t) => (await db.topicProgress.get(`${l.lang}|${t}`))?.known))
    if (known.every(Boolean)) continue
    await recordCourseLessonPass(l.lang, l.covers, st.answers['__best']?.ok ?? st.answers['__check']?.ok ?? 0.7)
  }
}
