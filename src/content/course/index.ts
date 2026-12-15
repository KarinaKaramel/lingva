import type { Cefr, Lang } from '../../core/types'
import type { CourseLesson } from './build'
import { enA1 } from './en'
import { enA2 } from './en-a2'
import { deA1 } from './de'
import { deA2 } from './de-a2'
import { esA1 } from './es'
import { esA2 } from './es-a2'
import { plA1 } from './pl'
import { plA2 } from './pl-a2'
import { arA1 } from './ar'
import { arKitab1 } from './ar-a1'
import { LIVE } from './live'
import type { Exercise } from '../../core/types'

export type { CourseLesson } from './build'

/** Bump when lessons change in a way that should restart unfinished lessons. */
export const COURSE_VERSION = 1

/** Ready-made textbook-style lessons; source textbooks are listed in docs/COURSE_SOURCES.md. */
export const COURSES: Record<Lang, CourseLesson[]> = { en: [...enA1, ...enA2], de: [...deA1, ...deA2], es: [...esA1, ...esA2], pl: [...plA1, ...plA2], ar: [...arA1, ...arKitab1] }

/** Which textbook each level follows (shown under the level heading). */
export const COURSE_BOOKS: Record<Lang, Partial<Record<Cefr, string>>> = {
  en: { A1: 'English File Beginner (Oxford)', A2: 'English File Elementary / Pre-Intermediate (Oxford)' },
  de: { A1: 'Netzwerk neu A1 (Klett)', A2: 'Netzwerk neu A2 (Klett)' },
  es: { A1: 'Aula internacional Plus 1 (Difusión)', A2: 'Aula internacional Plus 2 (Difusión)' },
  pl: { A1: 'POLSKI krok po kroku 1', A2: 'POLSKI krok po kroku 1–2' },
  ar: { PreA1: 'Alif Baa (Al-Kitaab, Georgetown)', A1: 'Al-Kitaab, часть 1 (Georgetown)' },
}

const ALL = Object.values(COURSES).flat()

// «Живой язык» blocks are written separately and attached to their lessons
for (const l of ALL) {
  const live = LIVE[l.id]
  if (live) l.live = { intro: live.intro, items: live.items, ex: live.ex.map((x, i) => ({ ...x, id: `${l.id}.v${i + 1}` }) as Exercise) }
}
export const courseLessonById = (id: string) => ALL.find((l) => l.id === id)
export function nextCourseLesson(l: CourseLesson) {
  const list = COURSES[l.lang]
  return list[list.indexOf(l) + 1]
}
/** Review checkpoints like «Revise and Check»: after every 3 lessons. */
export const REVIEW_EVERY = 3
