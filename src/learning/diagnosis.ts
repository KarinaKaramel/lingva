import type { Cefr, Lang, Skill } from '../core/types'
import { CEFR, cefrIndex, SKILL_LABEL } from '../core/types'
import { result, yesNoEstimate, type PlacementState } from './placement'

export type Section = 'placement' | 'yesno' | 'dictation' | 'writing' | 'speaking'
export const ALL_SKILLS: Skill[] = ['vocabActive', 'vocabPassive', 'grammar', 'reading', 'listening', 'writing', 'speaking', 'pronunciation', 'naturalSpeech', 'expression', 'idioms']

export interface DState {
  placement?: PlacementState
  yes?: string[]
  dict?: { level: Cefr; score: number }[]
  writing?: { level: Cefr; confidence: number; rationale: string; strengths: string[]; weaknesses: string[] }
  speaking?: { level: Cefr; confidence: number; rationale: string; pron?: string[]; limits?: string }
  skipped?: Section[]
}

export interface DiagResult {
  overall: Cefr
  confidence: number
  skills: Partial<Record<Skill, { level: Cefr; confidence: number; n: number }>>
  untested: Skill[]
  skipped: Section[]
  sectionScores: { section: Section; level: Cefr; skipped: boolean }[]
  strengths: string[]
  weaknesses: string[]
  vocabUnreliable: boolean
}

/** Sections that were part of this diagnostic but finished without an answer count as 0 (Pre-A1). */
export function skippedSections(st: DState, sectionsDone: string[]): Section[] {
  const s = new Set<Section>(st.skipped ?? [])
  // older diagnostics: a finished writing/speaking section without a result was a skip
  if (sectionsDone.includes('writing') && !st.writing) s.add('writing')
  if (sectionsDone.includes('speaking') && !st.speaking) s.add('speaking')
  if (sectionsDone.includes('dictation') && !st.dict?.length) s.add('dictation')
  return [...s]
}

export function computeDiagnosis(lang: Lang, st: DState, sectionsDone: string[]): DiagResult {
  const pr = st.placement ? result(st.placement) : null
  const skipped = skippedSections(st, sectionsDone)
  const skills: DiagResult['skills'] = { ...(pr?.skills ?? {}) }
  const sectionScores: DiagResult['sectionScores'] = []

  if (pr) sectionScores.push({ section: 'placement', level: pr.overall, skipped: false })

  const yn = st.yes ? yesNoEstimate(lang, new Set(st.yes)) : null
  // many «yes» to pseudowords → unreliable: neither a skill level nor part of the overall score
  if (yn?.reliable) {
    skills.vocabPassive = { level: yn.level, confidence: 0.7, n: 26 }
    sectionScores.push({ section: 'yesno', level: yn.level, skipped: false })
  }

  if (st.dict?.length) {
    const passed = st.dict.filter((d) => d.score >= 0.8).map((d) => cefrIndex(d.level))
    const lvl = CEFR[passed.length ? Math.max(...passed) : 0]
    skills.listening = { level: lvl, confidence: 0.5, n: st.dict.length }
    sectionScores.push({ section: 'dictation', level: lvl, skipped: false })
  }
  if (st.writing) {
    skills.writing = { level: st.writing.level, confidence: st.writing.confidence, n: 1 }
    sectionScores.push({ section: 'writing', level: st.writing.level, skipped: false })
  }
  if (st.speaking) {
    skills.speaking = { level: st.speaking.level, confidence: st.speaking.confidence, n: 1 }
    skills.expression = { level: st.speaking.level, confidence: st.speaking.confidence * 0.8, n: 1 }
    sectionScores.push({ section: 'speaking', level: st.speaking.level, skipped: false })
  }

  const SKILL_OF: Partial<Record<Section, Skill[]>> = { writing: ['writing'], speaking: ['speaking', 'expression'], dictation: ['listening'] }
  for (const s of skipped) {
    sectionScores.push({ section: s, level: 'PreA1', skipped: true })
    for (const k of SKILL_OF[s] ?? []) skills[k] = { level: 'PreA1', confidence: 0, n: 0 }
  }

  // overall = mean of every section of this diagnostic; a skipped section is 0
  const idx = sectionScores.length ? sectionScores.reduce((a, s) => a + cefrIndex(s.level), 0) / sectionScores.length : 0
  const overallIdx = Math.max(0, Math.min(CEFR.length - 1, Math.round(idx - 0.001)))
  const untested = ALL_SKILLS.filter((s) => !skills[s])

  const entries = Object.entries(skills) as [Skill, { level: Cefr; n: number }][]
  const strengths = entries.filter(([, v]) => v.n > 0 && cefrIndex(v.level) > overallIdx).map(([k]) => SKILL_LABEL[k])
  const weaknesses = entries.filter(([, v]) => v.n > 0 && cefrIndex(v.level) < overallIdx).map(([k]) => SKILL_LABEL[k])
  const measured = ALL_SKILLS.length - untested.length - skipped.length
  const confidence = Math.round(((pr?.confidence ?? 0.2) * 0.7 + (Math.max(0, measured) / ALL_SKILLS.length) * 0.3) * 100) / 100

  return {
    overall: CEFR[overallIdx], confidence, skills, untested, skipped, sectionScores,
    strengths: [...strengths, ...(st.writing?.strengths ?? [])],
    weaknesses: [...weaknesses, ...(st.writing?.weaknesses ?? [])],
    vocabUnreliable: !!yn && !yn.reliable,
  }
}
