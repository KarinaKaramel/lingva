import { describe, expect, it } from 'vitest'
import { lessonKey } from '../ai/prompts'
import { seriesExamLesson } from './lessons'
import { AUTHORED_LESSONS } from '../content'

describe('lesson series', () => {
  it('keeps lesson 1 cache keys unchanged and gives lesson 2 its own key', () => {
    expect(lessonKey('en.a1.be', 1)).toBe('lesson:en.a1.be:v1')
    expect(lessonKey('en.a1.be', 2)).toBe('lesson:en.a1.be:p2:v1')
  })
  it('topic exam takes the easier half from lesson 1 and the harder half from lesson 2', () => {
    const a = AUTHORED_LESSONS[0]
    const b = { ...a, id: `${a.topicId}.ai2`, exam: a.exam.map((e) => ({ ...e, id: `${e.id}-b` })) }
    const s = seriesExamLesson(a, b)
    expect(s.exam).toHaveLength(Math.min(5, a.exam.length) + Math.min(5, b.exam.length))
    expect(s.exam.slice(-1)[0].id.endsWith('-b')).toBe(true)
    expect(seriesExamLesson(a)).toBe(a)
  })
})
