import type { CourseLesson } from './build'

export type SecKind = 'start' | 'words' | 'dialogue' | 'grammar' | 'phrases' | 'reading' | 'pron' | 'culture' | 'live' | 'speak' | 'check' | 'finish'
export interface Sec { kind: SecKind; label: string; gi?: number }

/** Sections of a course lesson, in the order the player shows them. */
export function sectionsOf(l: CourseLesson): Sec[] {
  const s: Sec[] = [{ kind: 'start', label: 'Начало' }, { kind: 'words', label: 'Слова' }, { kind: 'dialogue', label: 'Диалог' }]
  l.grammar.forEach((g, gi) => s.push({ kind: 'grammar', label: g.title, gi }))
  s.push({ kind: 'phrases', label: 'Фразы' })
  if (l.reading) s.push({ kind: 'reading', label: 'Чтение' })
  if (l.pron) s.push({ kind: 'pron', label: 'Произношение' })
  if (l.culture) s.push({ kind: 'culture', label: 'Страна и люди' })
  // after the fixed sections, so lessons already in progress keep their position
  if (l.live) s.push({ kind: 'live', label: 'Живой язык' })
  s.push({ kind: 'speak', label: 'Говорим и пишем' }, { kind: 'check', label: 'Проверь себя' }, { kind: 'finish', label: 'Итог' })
  return s
}

/** Rough minutes a section takes: reading the explanation + ~45 s per exercise. */
export function sectionMinutes(l: CourseLesson, s: Sec): number {
  const EX = 0.75
  switch (s.kind) {
    case 'start': return 2
    case 'words': return 2 + l.words.reduce((a, g) => a + g.items.length, 0) * 0.25
    case 'dialogue': return 3 + l.listen.length * EX
    case 'grammar': return 3 + l.grammar[s.gi ?? 0].ex.length * EX
    case 'phrases': return 2
    case 'reading': return 3 + (l.reading?.ex.length ?? 0) * EX
    case 'pron': return 3
    case 'culture': return 1
    case 'live': return 3 + (l.live?.ex.length ?? 0) * EX
    case 'speak': return 8
    case 'check': return l.check.length * EX
    case 'finish': return 1
  }
}

export const lessonMinutes = (l: CourseLesson) => Math.round(sectionsOf(l).reduce((a, s) => a + sectionMinutes(l, s), 0))
