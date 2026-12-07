import { describe, expect, it } from 'vitest'
import { dictationScore, gradeText, normalize } from './grading'
import { answer, nextItem, result, startPlacement, yesNoEstimate } from './placement'
import { needScore, orderAvoidingInterference, planDay, planWeek, type LangSignal } from './planner'
import { ratingFrom, Rating } from './srs'
import { PLACEMENT } from '../content/placement'
import { AUTHORED_LESSONS, CURRICULA } from '../content'
import { LANGS } from '../core/types'

describe('grading', () => {
  it('accepts contractions and punctuation differences', () => {
    expect(gradeText("I've worked here since March", ['I have worked here since March.'], 'en').verdict).toBe('correct')
    expect(gradeText('i SENT it yesterday!', ['I sent it yesterday.'], 'en').score).toBe(1)
  })
  it('gives partial credit for missing diacritics', () => {
    const g = gradeText('Estoy cansada y la tienda esta cerrada', ['Estoy cansada y la tienda está cerrada'], 'es')
    expect(g.verdict).toBe('partial')
    expect(g.score).toBeGreaterThan(0.5)
  })
  it('treats a small typo as partial, a different answer as wrong', () => {
    expect(gradeText('Ich brauche einen Termn', ['Ich brauche einen Termin'], 'de').verdict).toBe('partial')
    expect(gradeText('Ich habe Hunger', ['Ich brauche einen Termin'], 'de').verdict).toBe('wrong')
  })
  it('ignores Arabic harakat and accepts Latin transliteration with macrons', () => {
    expect(gradeText('بَاب', ['باب'], 'ar').verdict).toBe('correct')
    expect(gradeText('bab', ['bāb'], 'ar').verdict).toBe('correct')
  })
  it('accepts several correct answers and multi-gap separators', () => {
    expect(gradeText('have / worked / worked', ['have worked worked'], 'en').verdict).toBe('correct')
    expect(gradeText('—', ['—', ''], 'en').verdict).toBe('correct')
  })
  it('scores dictation by words', () => {
    expect(dictationScore('I usually get up at seven', 'I usually get up at seven.', 'en').score).toBe(1)
    expect(dictationScore('I usual get up at seven', 'I usually get up at seven.', 'en').score).toBeLessThan(1)
  })
  it('normalizes Polish without dropping letters', () => {
    expect(normalize('Nie lubię kawy.', 'pl')).toBe('nie lubię kawy')
  })
})

describe('placement', () => {
  it('climbs for a strong learner and stops', () => {
    let s = startPlacement('en', 'A2')
    for (let i = 0; i < 30 && !s.done; i++) { const it = nextItem(s); if (!it) break; s = answer(s, it, true) }
    expect(s.done).toBe(true)
    expect(['C1', 'C2']).toContain(result(s).overall)
  })
  it('descends for a beginner', () => {
    let s = startPlacement('de', 'B1')
    for (let i = 0; i < 30 && !s.done; i++) { const it = nextItem(s); if (!it) break; s = answer(s, it, it.level === 'PreA1') }
    expect(['PreA1', 'A1']).toContain(result(s).overall)
  })
  it('estimates vocabulary with guessing correction', () => {
    const r = yesNoEstimate('en', new Set(['house', 'water', 'happy', 'tomorrow', 'cheap', 'improve', 'borrow', 'deadline', 'shy', 'avoid']))
    expect(r?.level).toBe('B1')
    const liar = yesNoEstimate('en', new Set(['house', 'plarket', 'drimble', 'sprove', 'flendish', 'mucklet', 'brazzle']))
    expect(liar?.reliable).toBe(false)
  })
  it('has items for every language and level', () => {
    for (const l of LANGS) expect(PLACEMENT[l].length).toBeGreaterThanOrEqual(20)
  })
})

describe('content integrity', () => {
  it('every authored lesson points to an existing topic and has a 10-question exam', () => {
    for (const l of AUTHORED_LESSONS) {
      expect(CURRICULA[l.lang].topics.some((t) => t.id === l.topicId)).toBe(true)
      expect(l.exam.length).toBe(10)
      for (const e of [...l.exercises, ...l.exam]) if (e.t === 'mcq' || e.t === 'listen') expect(e.a).toBeLessThan(e.opts.length)
    }
  })
  it('curriculum prerequisites exist and topic ids are unique', () => {
    for (const l of LANGS) {
      const ids = CURRICULA[l].topics.map((t) => t.id)
      expect(new Set(ids).size).toBe(ids.length)
      for (const t of CURRICULA[l].topics) for (const p of t.prereq) expect(ids).toContain(p)
    }
  })
})

const sig = (lang: LangSignal['lang'], o: Partial<LangSignal> = {}): LangSignal => ({ lang, priority: 3, target: 'B2', current: 'A2', due: 0, avgR: 1, daysIdle: 0, errorRate: 0, retentionChecks: 0, hasDiagnostic: true, ...o })

describe('planner', () => {
  it('prioritises a language with overdue reviews and idle days', () => {
    const a = needScore(sig('en'), 60).total
    const b = needScore(sig('pl', { due: 80, daysIdle: 6, avgR: 0.7 }), 60).total
    expect(b).toBeGreaterThan(a)
  })
  it('limits languages per day and caps reviews', () => {
    const plans = planDay([sig('en'), sig('de'), sig('es'), sig('pl', { due: 500 }), sig('ar')], { minutesPerDay: 45 })
    expect(plans.length).toBe(2)
    const pl = plans.find((p) => p.lang === 'pl')!
    expect(pl.blocks[0].why).toMatch(/следующие дни/)
  })
  it('does not put English and German next to each other when avoidable', () => {
    const order = orderAvoidingInterference([
      { lang: 'en', minutes: 20, need: 1, blocks: [], reasons: [] },
      { lang: 'de', minutes: 20, need: 1, blocks: [], reasons: [] },
      { lang: 'es', minutes: 20, need: 1, blocks: [], reasons: [] },
    ]).map((p) => p.lang)
    expect(order).toEqual(['en', 'es', 'de'])
  })
  it('rotates all five languages within a week', () => {
    const week = planWeek(['en', 'de', 'es', 'pl', 'ar'].map((l) => sig(l as LangSignal['lang'])), { minutesPerDay: 45 })
    const seen = new Set(week.flatMap((d) => d.plans.map((p) => p.lang)))
    expect(seen.size).toBe(5)
  })
})

describe('srs rating', () => {
  it('maps answers to FSRS ratings', () => {
    expect(ratingFrom(0, false, 1000, true)).toBe(Rating.Again)
    expect(ratingFrom(1, true, 1000, true)).toBe(Rating.Hard)
    expect(ratingFrom(1, false, 2000, true)).toBe(Rating.Easy)
    expect(ratingFrom(1, false, 20000, true)).toBe(Rating.Good)
  })
})

import { computeDiagnosis } from './diagnosis'
import { answer as pAnswer, nextItem as pNext, startPlacement as pStart } from './placement'

describe('diagnosis: skipped sections count as 0', () => {
  const strongPlacement = () => {
    let s = pStart('pl', 'A2')
    for (let i = 0; i < 30 && !s.done; i++) { const it = pNext(s); if (!it) break; s = pAnswer(s, it, ['PreA1', 'A1', 'A2', 'B1'].includes(it.level)) }
    return s
  }
  it('lowers the overall level when writing and speaking are skipped', () => {
    const placement = strongPlacement()
    const full = computeDiagnosis('pl', { placement, writing: { level: 'B1', confidence: 0.6, rationale: '', strengths: [], weaknesses: [] }, speaking: { level: 'B1', confidence: 0.6, rationale: '' } }, ['placement', 'writing', 'speaking'])
    const skipped = computeDiagnosis('pl', { placement, skipped: ['writing', 'speaking'] }, ['placement', 'writing', 'speaking'])
    expect(full.overall).toBe('B1')
    expect(['PreA1', 'A1']).toContain(skipped.overall)
    expect(skipped.skills.writing?.level).toBe('PreA1')
    expect(skipped.skipped).toEqual(['writing', 'speaking'])
  })
  it('treats old diagnostics (section done, no result) as skipped', () => {
    const r = computeDiagnosis('pl', { placement: strongPlacement() }, ['placement', 'writing', 'speaking'])
    expect(r.skipped).toContain('writing')
    expect(r.overall).not.toBe('B1')
  })
})

import { rankVoices, voiceQuality } from '../voice/voice'

describe('voice choice', () => {
  const v = (name: string, lang: string, extra: Partial<SpeechSynthesisVoice> = {}) => ({ name, lang, voiceURI: `com.apple.voice.${name}`, localService: true, default: false, ...extra }) as SpeechSynthesisVoice
  it('prefers premium/enhanced voices and never picks novelty ones', () => {
    const list = [v('Albert', 'en-US'), v('Fred', 'en-US'), v('Samantha', 'en-US'), v('Ava (Premium)', 'en-US'), v('Zoe (Enhanced)', 'en-US')]
    expect(rankVoices(list, 'en-US')[0].name).toBe('Ava (Premium)')
    expect(voiceQuality(v('Albert', 'en-US'))).toBe('novelty')
  })
  it('understands Russian iOS labels and prefers the chosen region', () => {
    const list = [v('Mónica', 'es-ES'), v('Paulina (улучшенный)', 'es-MX'), v('Mónica (улучшенный)', 'es-ES')]
    expect(rankVoices(list, 'es-ES')[0].name).toBe('Mónica (улучшенный)')
  })
})

describe('course structure', () => {
  it('every language has a full course with thematic units on every level', () => {
    for (const l of LANGS) {
      const c = CURRICULA[l]
      expect(c.topics.length).toBeGreaterThanOrEqual(120)
      for (const lvl of ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const) expect(c.modules.filter((m) => m.level === lvl).length).toBeGreaterThanOrEqual(1)
      for (const t of c.topics) expect(c.modules.some((m) => m.id === t.module)).toBe(true)
    }
  })
})
