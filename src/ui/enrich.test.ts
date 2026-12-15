import 'fake-indexeddb/auto'
import { describe, expect, test, vi } from 'vitest'

vi.mock('../ai/client', () => ({ aiAvailable: async () => true }))
vi.mock('../ai/prompts', () => ({
  wordCard: async () => ({
    lemma: 'لُغة', ipa: 'luɣa', pos: 'сущ.', forms: 'мн. لُغات', aiGenerated: true,
    senses: [
      { id: 's1', meaning: 'язык (речь)', frequent: true, examples: [{ t: 'اللغة العربية', tr: 'арабский язык' }] },
      { id: 's2', meaning: 'наречие, говор', frequent: true },
      { id: 's3', meaning: 'лексика', frequent: false, register: 'редк.' },
    ],
    synonyms: [{ w: 'لِسان', diff: 'язык как орган и как речь' }],
  }),
}))

import { db } from '../core/db'
import { enrichWord, needsEnrich, saveWord, wordId } from './words'

describe('lesson words get the full dictionary card', () => {
  test('keeps the lesson meaning first and adds other meanings, forms, synonyms', async () => {
    await saveWord('ar', { lemma: 'لُغة', translit: 'lugha', senses: [{ id: 's1', meaning: 'язык', frequent: true }] }, 'lesson', ['Pre-A1 · урок 7'])
    const id = wordId('ar', 'لُغة')
    expect(needsEnrich((await db.words.get(id))!)).toBe(true)
    await enrichWord(id)
    const w = (await db.words.get(id))!
    expect(w.entry.enriched).toBe(true)
    expect(w.entry.senses[0].id).toBe('s1')
    expect(w.entry.senses[0].meaning).toBe('язык')
    expect(w.entry.senses[0].examples?.[0].tr).toBe('арабский язык')
    expect(w.entry.senses.map((s) => s.meaning)).toEqual(['язык', 'наречие, говор', 'лексика'])
    expect(w.entry.synonyms?.[0].w).toBe('لِسان')
    expect(w.entry.forms).toBe('мн. لُغات')
    expect(w.entry.translit).toBe('lugha')
    expect(w.tags).toEqual(['Pre-A1 · урок 7'])
    expect(needsEnrich(w)).toBe(false)
  })
})
