import { describe, expect, it } from 'vitest'
import { COURSES } from '.'
import { CURRICULA } from '..'
import { gradeText } from '../../learning/grading'
import type { Exercise, Lang } from '../../core/types'

const allEx = (l: (typeof COURSES)['en'][number]) => [...l.listen, ...l.grammar.flatMap((g) => g.ex), ...(l.reading?.ex ?? []), ...(l.live?.ex ?? []), ...l.check]

describe('textbook course content', () => {
  it('live-language blocks are attached to the planned lessons', () => {
    const withLive = Object.values(COURSES).flat().filter((l) => l.live).map((l) => l.id)
    expect(withLive.length).toBe(25)
  })

  for (const lang of Object.keys(COURSES) as Lang[]) {
    const lessons = COURSES[lang]
    it(`${lang}: lessons are complete and consistent`, () => {
      const ids = new Set<string>()
      for (const l of lessons) {
        expect(l.title && l.titleT && l.intro, l.id).toBeTruthy()
        expect(l.goals.length, l.id).toBeGreaterThanOrEqual(3)
        expect(l.words.flatMap((g) => g.items).length, `${l.id} words`).toBeGreaterThanOrEqual(12)
        expect(l.dialogue.lines.length, `${l.id} dialogue`).toBeGreaterThanOrEqual(6)
        expect(l.grammar.length, `${l.id} grammar`).toBeGreaterThanOrEqual(1)
        for (const g of l.grammar) expect(g.ex.length, `${l.id} ${g.title}`).toBeGreaterThanOrEqual(4)
        expect(l.phrases.length, `${l.id} phrases`).toBeGreaterThanOrEqual(5)
        expect(l.check.length, `${l.id} check`).toBeGreaterThanOrEqual(8)
        expect(l.speaking.length).toBeGreaterThanOrEqual(2)
        for (const c of l.covers) expect(CURRICULA[lang].topics.some((t) => t.id === c), `${l.id} covers ${c}`).toBe(true)
        for (const w of l.words.flatMap((g) => g.items)) expect(w.w && w.tr, `${l.id} word ${w.w}`).toBeTruthy()
        for (const d of l.dialogue.lines) expect(d.who && d.t && d.tr, `${l.id} line ${d.t}`).toBeTruthy()
        if (l.live) {
          expect(l.live.items.length, `${l.id} live items`).toBeGreaterThanOrEqual(6)
          expect(l.live.ex.length, `${l.id} live ex`).toBeGreaterThanOrEqual(3)
          for (const w of l.live.items) expect(w.w && w.tr && !w.tr.includes('||'), `${l.id} live ${w.w}`).toBeTruthy()
        }
        for (const e of allEx(l)) {
          expect(ids.has(e.id), e.id).toBe(false)
          ids.add(e.id)
          check(e, lang, l.id)
        }
      }
    })
  }
})

function check(e: Exercise, lang: Lang, where: string) {
  const at = `${where} ${e.id}`
  switch (e.t) {
    case 'mcq': case 'listen':
      expect(e.opts.length, at).toBeGreaterThanOrEqual(2)
      expect(e.a, at).toBeGreaterThanOrEqual(0)
      expect(e.a, at).toBeLessThan(e.opts.length)
      expect(new Set(e.opts).size, `${at} duplicate options`).toBe(e.opts.length)
      break
    case 'gap':
      expect(e.q.includes('___'), `${at} gap marker`).toBe(true)
      expect(e.a.length && e.a.every(Boolean), at).toBeTruthy()
      break
    case 'order': {
      // the words must rebuild the first accepted answer exactly
      const target = e.a[0].replace(/[.?!]$/, '').split(/\s+/).sort().join(' ')
      expect([...e.words].sort().join(' '), at).toBe(target)
      expect(gradeText(e.a[0].replace(/[.?!]$/, ''), e.a, lang).score, at).toBe(1)
      break
    }
    case 'match':
      expect(e.pairs.length, at).toBeGreaterThanOrEqual(3)
      expect(new Set(e.pairs.map((p) => p[0])).size, `${at} duplicate left`).toBe(e.pairs.length)
      expect(new Set(e.pairs.map((p) => p[1])).size, `${at} duplicate right`).toBe(e.pairs.length)
      break
    case 'translate': case 'fix': case 'transform':
      expect(e.a.length && e.a.every(Boolean), at).toBeTruthy()
      if (e.t === 'fix') expect(e.a.some((a) => gradeText(e.q, [a], lang).score === 1), `${at} the wrong sentence is already correct`).toBe(false)
      break
    case 'dictation':
      expect(e.text, at).toBeTruthy()
      break
  }
}
