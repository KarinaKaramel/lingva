import { useMemo, useState } from 'react'
import type { Exercise as Ex, Lang, Lesson } from '../core/types'
import { recordAttempt, recordExam, markKnown, recordRetention } from '../learning/progress'
import { Exercise, type ExResult } from './Exercise'
import { Bar, Btn, Card, Note } from './kit'
import { Md } from './Md'

export type ExamMode = 'exam' | 'skip' | 'retention'

/** 10 questions of rising difficulty; two misses in a row trigger a short remedial step with an easier item. */
export function ExamRunner({ lesson, lang, mode, onFinish }: { lesson: Lesson; lang: Lang; mode: ExamMode; onFinish: (score: number) => void }) {
  const base = useMemo<Ex[]>(() => {
    if (mode === 'retention') {
      const pool = [...lesson.exam, ...lesson.exercises.filter((e) => (e.stage ?? 0) >= 3 && e.t !== 'speak' && e.t !== 'write')]
      return pool.map((e) => [Math.random(), e] as const).sort((a, b) => a[0] - b[0]).map((x) => x[1]).slice(0, 6)
    }
    return lesson.exam
  }, [lesson, mode])
  const easy = useMemo(() => lesson.exercises.filter((e) => (e.stage ?? 1) <= 2 && (e.t === 'mcq' || e.t === 'match')), [lesson])
  const [queue, setQueue] = useState<{ ex: Ex; remedial?: boolean }[]>(base.map((ex) => ({ ex })))
  const [i, setI] = useState(0)
  const [scores, setScores] = useState<number[]>([])
  const [streakWrong, setStreakWrong] = useState(0)
  const [remedy, setRemedy] = useState(false)
  const [final, setFinal] = useState<number | null>(null)

  const done = async (r: ExResult) => {
    const item = queue[i]
    await recordAttempt({ lang, topicId: lesson.topicId, lessonId: lesson.id, exType: 'exam', skill: item.ex.skill, stage: mode === 'retention' ? 5 : 4, score: r.score, hint: r.hint, ms: r.ms, at: Date.now(), verified: r.verified })
    const newScores = item.remedial ? scores : [...scores, r.score]
    setScores(newScores)
    const wrong = r.score < 0.5 ? streakWrong + 1 : 0
    setStreakWrong(wrong)
    let q = queue
    if (wrong >= 2 && !item.remedial && easy.length) {
      const pick = easy[Math.floor(Math.random() * easy.length)]
      q = [...queue.slice(0, i + 1), { ex: { ...pick, id: `${pick.id}-r${i}` }, remedial: true }, ...queue.slice(i + 1)]
      setQueue(q)
      setRemedy(true)
      setStreakWrong(0)
    }
    if (i + 1 >= q.length) {
      const score = newScores.length ? newScores.reduce((a, b) => a + b, 0) / newScores.length : 0
      if (mode === 'exam') await recordExam(lang, lesson.topicId, score)
      if (mode === 'skip') await markKnown(lang, lesson.topicId, score)
      if (mode === 'retention') await recordRetention(lang, lesson.topicId, score)
      setFinal(score)
      return
    }
    setI(i + 1)
  }

  if (final !== null) {
    const ok = final >= 0.8
    return (
      <Card className="space-y-3">
        <p className="text-3xl font-semibold">{Math.round(final * 100)}%</p>
        <Note tone={ok ? 'good' : 'warn'}>
          {mode === 'skip' && (ok ? 'Тема засчитана как известная — её можно не проходить.' : 'Есть пробелы — лучше пройти урок. Ошибки сохранены в базу.')}
          {mode === 'exam' && (ok ? 'Экзамен сдан. Через 3 дня будет отсроченная проверка — только после неё тема считается освоенной.' : 'Пока ниже 80%. Вернись к объяснению и практике, затем попробуй снова — ошибки уже в базе для тренировки.')}
          {mode === 'retention' && (ok ? 'Материал удержался — тема освоена.' : 'Часть забылась — тема вернулась в практику, повторная проверка завтра.')}
        </Note>
        <Btn onClick={() => onFinish(final)}>Готово</Btn>
      </Card>
    )
  }

  const item = queue[i]
  const counted = queue.filter((x) => !x.remedial).length
  const pos = queue.slice(0, i + 1).filter((x) => !x.remedial).length
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 text-sm text-mute"><span>{item.remedial ? 'Закрепим основу' : `Вопрос ${pos} из ${counted}`}</span><Bar value={pos / counted} className="flex-1" /></div>
      {remedy && item.remedial && (
        <Note tone="warn">
          Две ошибки подряд — вернёмся к основе на минуту. Повтори ключевое правило:
          <div className="mt-2 max-h-48 overflow-y-auto rounded-lg bg-card p-2"><Md text={lesson.cheatsheet} /></div>
        </Note>
      )}
      <Exercise key={item.ex.id + i} ex={item.ex} lang={lang} topicId={lesson.topicId} onDone={(r) => { setRemedy(false); done(r) }} examMode />
    </div>
  )
}
