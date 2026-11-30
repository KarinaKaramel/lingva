import type { Curriculum, Lang, Lesson, Topic } from '../core/types'
import { enCurriculum } from './curricula/en'
import { deCurriculum } from './curricula/de'
import { esCurriculum } from './curricula/es'
import { plCurriculum } from './curricula/pl'
import { arCurriculum } from './curricula/ar'
import { enLessons } from './lessons/en'
import { deLessons } from './lessons/de'
import { esLessons } from './lessons/es'
import { plLessons } from './lessons/pl'
import { arLessons } from './lessons/ar'

export const CURRICULA: Record<Lang, Curriculum> = { en: enCurriculum, de: deCurriculum, es: esCurriculum, pl: plCurriculum, ar: arCurriculum }
export const AUTHORED_LESSONS: Lesson[] = [...enLessons, ...deLessons, ...esLessons, ...plLessons, ...arLessons]

export const topicById = (id: string): Topic | undefined => CURRICULA[id.split('.')[0] as Lang]?.topics.find((t) => t.id === id)
export const authoredLessonForTopic = (topicId: string) => AUTHORED_LESSONS.find((l) => l.topicId === topicId)
export const lessonById = (id: string) => AUTHORED_LESSONS.find((l) => l.id === id)
