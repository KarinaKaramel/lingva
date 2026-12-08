import type { Lang } from '../../core/types'
import type { CourseLesson } from './build'
import { enA1 } from './en'
import { deA1 } from './de'
import { esA1 } from './es'
import { plA1 } from './pl'
import { arA1 } from './ar'

export type { CourseLesson } from './build'

/** Bump when lessons change in a way that should restart unfinished lessons. */
export const COURSE_VERSION = 1

/** Ready-made textbook-style lessons; source textbooks are listed in docs/COURSE_SOURCES.md. */
export const COURSES: Record<Lang, CourseLesson[]> = { en: enA1, de: deA1, es: esA1, pl: plA1, ar: arA1 }

export const COURSE_BOOKS: Record<Lang, string> = {
  en: 'по схеме English File Beginner (Oxford)',
  de: 'по схеме Netzwerk neu A1 (Klett)',
  es: 'по схеме Aula internacional 1 (Difusión)',
  pl: 'по схеме POLSKI krok po kroku 1',
  ar: 'по схеме Alif Baa (Al-Kitaab, Georgetown)',
}

const ALL = Object.values(COURSES).flat()
export const courseLessonById = (id: string) => ALL.find((l) => l.id === id)
export function nextCourseLesson(l: CourseLesson) {
  const list = COURSES[l.lang]
  return list[list.indexOf(l) + 1]
}
/** Review checkpoints like «Revise and Check»: after every 3 lessons. */
export const REVIEW_EVERY = 3
