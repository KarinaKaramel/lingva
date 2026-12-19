import { t } from '../core/i18n'
import { Card, Header, Page, Row } from '../ui/kit'
import { LangSwitch } from '../ui/LangSwitch'

const ITEMS = [
  { to: '/languages', icon: '◎', title: 'Мои языки', sub: 'уровни, цели, траектории, режим тьютора' },
  { to: '/planner', icon: '▦', title: 'План по дням', sub: 'уроки по порядку на 2 недели, время, дни, приоритеты' },
  { to: '/grammar', icon: '§', title: 'Грамматика', sub: 'справочник по всем темам' },
  { to: '/songs', icon: '♪', title: 'Слова из песен', sub: 'сленг и разговорные слова из современных песен' },
  { to: '/tutor', icon: '✦', title: 'Тьютор', sub: 'AI-собеседник и разбор ошибок' },
  { to: '/reading', icon: '❡', title: 'Чтение и аудирование', sub: 'тексты, клик по слову, озвучка' },
  { to: '/speaking', icon: '◉', title: 'Разговорная практика', sub: 'голосовые диалоги, shadowing, анализ' },
  { to: '/writing', icon: '✎', title: 'Письменная практика', sub: 'тексты и исправления' },
  { to: '/mistakes', icon: '✗', title: 'Мои ошибки', sub: 'база ошибок и тренировка' },
  { to: '/tests', icon: '✓', title: 'Тестирование', sub: 'диагностика, удержание, антииллюзия' },
  { to: '/cheatsheets', icon: '▭', title: 'Шпаргалки', sub: 'библиотека, избранное, экспорт' },
  { to: '/intensive', icon: '⚡︎', title: 'Интенсив 20 часов', sub: '10 занятий по 2 часа' },
  { to: '/compare', icon: '⇄', title: 'Сравнение языков', sub: 'таблицы и переключение' },
  { to: '/resources', icon: '☰', title: 'Библиотека материалов', sub: 'проверенные ресурсы по уровням' },
  { to: '/analytics', icon: '▲', title: 'Аналитика', sub: 'прогресс, карта знаний, слабые места' },
  { to: '/settings', icon: '⚙︎', title: 'Настройки', sub: 'аккаунт, синхронизация, AI, голос, бэкап' },
]

export default function More() {
  return (
    <>
      <Header title={t('Ещё')} right={<LangSwitch />} />
      <Page><Card className="!py-1">{ITEMS.map((i) => <Row key={i.to} to={i.to} icon={i.icon} title={t(i.title)} sub={i.sub} />)}</Card></Page>
    </>
  )
}
