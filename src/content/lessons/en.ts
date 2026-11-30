import type { Lesson } from '../../core/types'

const ppVsPs: Lesson = {
  id: 'en.b1.pp-vs-ps.l1', topicId: 'en.b1.pp-vs-ps', lang: 'en', version: 1, source: 'authored',
  title: 'Present Perfect или Past Simple: дело не в маркерах, а во взгляде',
  goal: 'Научиться выбирать между Present Perfect и Past Simple по смыслу — по тому, как говорящий связывает событие с моментом речи.',
  outcome: [
    'Объясняю разницу своими словами',
    'Выбираю время в ситуациях без «слов-маркеров»',
    'Понимаю американские и британские различия (did you eat yet? / have you eaten yet?)',
    'Рассказываю о своём опыте и недавних событиях на работе',
  ],
  review: '- **Past Simple**: V2 / did + V1 — *I sent it. Did you send it?*\n- **Present Perfect**: have/has + V3 — *I have sent it. Has she sent it?*\n- Неправильные глаголы: go–went–gone, see–saw–seen, write–wrote–written.',
  intro: 'По-русски «я отправила отчёт» — одна форма. По-английски их две, и выбор зависит не от того, *когда* случилось событие, а от того, **куда смотрит говорящий**: на прошлое или на сейчас.',
  grammar: `## Главная идея
**Past Simple** — окно в прошлое. Событие закончено и привязано к моменту, который *закрыт*: вчера, в 2019, когда я жила в Киеве, на прошлой встрече. Сейчас нас интересует само событие в прошлом.

**Present Perfect** — взгляд из настоящего. Событие произошло в прошлом, но говорящему важно, **что есть сейчас**: результат, опыт, новость, незакрытый период.

> Ключевой вопрос: *этот период времени ещё открыт или событие важно для «сейчас»?* Да → Present Perfect. Нет, это история «тогда» → Past Simple.

## Когда Present Perfect
| Значение | Пример | Почему |
|---|---|---|
| Результат сейчас | *I've lost my keys.* (сейчас их нет) | важно состояние сейчас |
| Опыт за жизнь | *Have you ever been to Spain?* | жизнь — открытый период |
| Новость | *The client has approved the scope!* | свежая информация |
| Незакрытый период | *I've had three meetings today.* | «сегодня» ещё не кончилось |
| От прошлого до сейчас | *I've worked here since 2022.* | действие продолжается |

## Когда Past Simple
| Значение | Пример |
|---|---|
| Указано законченное время | *I sent it yesterday / at 10 / last week.* |
| Время понятно из контекста | *How was the demo? — It went well.* (демо уже было, обсуждаем его) |
| Человек/период больше не связан с настоящим | *Shakespeare wrote 39 plays.* (он больше не пишет) |
| Цепочка событий — рассказ | *I opened the ticket, read the logs and found the bug.* |

## Типичная схема разговора
Новость в Present Perfect → детали в Past Simple:
*I've finally finished the requirements doc! — Great, when did you finish? — I sent it last night.*

## Ловушки для русскоязычных
1. **Нельзя Present Perfect с законченным временем:** ~~I have sent it yesterday~~ → *I sent it yesterday.*
2. **when-вопрос — почти всегда Past Simple:** ~~When have you arrived?~~ → *When did you arrive?*
3. **«Я работаю здесь 3 года»** — это Present Perfect (Continuous), а не Present Simple: *I've worked / I've been working here for 3 years.*
4. **today / this week / this month** — Present Perfect, если период не закончен; Past Simple, если смотрим на закончившуюся часть: *I've had two coffees today* (утро), но *I had a big lunch today* (обед уже позади как отдельный эпизод).

## Американский vs британский
В американском разговорном с *just, already, yet* часто используют Past Simple: *Did you eat yet? I just saw him.* В британском норма — *Have you eaten yet? I've just seen him.* Оба варианта правильные в своих вариантах языка; на экзаменах (IELTS, Cambridge) безопаснее Present Perfect.

## Отрицания и вопросы
- PP: *I haven't read it yet. Has the PM replied?*
- PS: *I didn't read it. Did the PM reply?*`,
  vocab: [
    { w: 'to approve', tr: 'утвердить, одобрить', pos: 'v', ex: 'The client has approved the budget.', exTr: 'Клиент утвердил бюджет.' },
    { w: 'deadline', tr: 'срок сдачи', pos: 'n', ex: 'We missed the deadline last sprint.', exTr: 'Мы сорвали срок в прошлом спринте.' },
    { w: 'to ship', tr: 'выпустить (продукт, фичу)', pos: 'v', note: 'IT-сленг, нейтрально в работе', ex: "We've shipped the new onboarding.", exTr: 'Мы выпустили новый онбординг.' },
    { w: 'so far', tr: 'пока что, на данный момент', pos: 'adv', note: 'маркер незакрытого периода → PP', ex: "So far we've interviewed five users." },
    { w: 'recently / lately', tr: 'недавно / в последнее время', pos: 'adv', ex: "Have you talked to Tom lately?" },
    { w: 'ever / never', tr: 'когда-либо / никогда', pos: 'adv', ex: "I've never worked with Jira before." },
    { w: 'yet / already / just', tr: 'ещё (не) / уже / только что', pos: 'adv', note: 'yet — в вопросах и отрицаниях в конце', ex: "Has she replied yet? — She's just replied." },
    { w: 'to follow up', tr: 'напомнить, вернуться к вопросу', pos: 'phr v', ex: 'I followed up with the vendor on Monday.' },
  ],
  examples: [
    { t: "I've updated the user stories. Can you take a look?", tr: 'Я обновила user stories. Посмотришь?', note: 'результат сейчас — просьба посмотреть' },
    { t: 'I updated the user stories on Friday, but the scope has changed since then.', tr: 'Я обновила истории в пятницу, но с тех пор объём изменился.', note: 'пятница закрыта → PS; «с тех пор до сейчас» → PP' },
    { t: 'Have you ever presented to a C-level audience?', tr: 'Ты когда-нибудь презентовала руководству?', note: 'опыт за жизнь' },
    { t: 'When did you join the company?', tr: 'Когда ты пришла в компанию?', note: 'when → PS' },
    { t: "She's been to Warsaw twice this year.", tr: 'В этом году она дважды была в Варшаве.', note: 'been to = съездить и вернуться' },
  ],
  dialogue: {
    title: 'Утренний созвон',
    lines: [
      { who: 'Mark', t: "Morning! Have you seen the feedback from the client?", tr: 'Доброе! Ты видела отзыв клиента?' },
      { who: 'Karina', t: "Yes, I've just read it. They've asked for two more fields in the form.", tr: 'Да, только что прочитала. Они попросили ещё два поля в форме.' },
      { who: 'Mark', t: 'When did they send it?', tr: 'Когда они его прислали?' },
      { who: 'Karina', t: 'Late last night. I replied this morning and asked for examples.', tr: 'Вчера поздно вечером. Я ответила утром и попросила примеры.' },
      { who: 'Mark', t: "Great. Has anyone updated the spec yet?", tr: 'Отлично. Кто-нибудь уже обновил спецификацию?' },
      { who: 'Karina', t: "Not yet. I've blocked an hour after lunch for it.", tr: 'Ещё нет. Я забронировала на это час после обеда.' },
    ],
  },
  exercises: [
    { id: 'e1', t: 'mcq', stage: 1, skill: 'grammar', q: 'I ___ my laptop — I can’t find it anywhere.', opts: ['lost', "have lost", 'was losing'], a: 1, why: 'Важно состояние сейчас (ноутбука нет) → Present Perfect.' },
    { id: 'e2', t: 'mcq', stage: 1, skill: 'grammar', q: 'We ___ the release last Thursday.', opts: ['have shipped', 'shipped', 'have been shipping'], a: 1, why: '«Last Thursday» — закрытое время → Past Simple.' },
    { id: 'e3', t: 'mcq', stage: 2, skill: 'grammar', q: 'Какое предложение звучит как НОВОСТЬ, а не рассказ?', opts: ['The CEO resigned in 2021.', 'The CEO has resigned!', 'The CEO was resigning.'], a: 1, why: 'Present Perfect подаёт событие как свежую новость, важную сейчас.' },
    { id: 'e4', t: 'gap', stage: 3, skill: 'grammar', q: '— ___ you ever ___ (work) remotely? — Yes, I ___ (work) remotely in 2020.', a: ['have worked worked', 'Have worked worked', 'have / worked / worked', 'Have / worked / worked'], hint: 'опыт → PP; 2020 → PS', why: 'Вопрос об опыте за жизнь → Have you ever worked; ответ с конкретным годом → worked.' },
    { id: 'e5', t: 'fix', stage: 3, skill: 'grammar', err: 'grammar', q: 'I have sent the invoice yesterday.', a: ['I sent the invoice yesterday.', 'I sent the invoice yesterday'], why: 'С законченным временем (yesterday) Present Perfect невозможен.' },
    { id: 'e6', t: 'fix', stage: 3, skill: 'grammar', err: 'grammar', q: 'When have you started this project?', a: ['When did you start this project?', 'When did you start this project'], why: 'Вопрос when спрашивает о моменте в прошлом → Past Simple.' },
    { id: 'e7', t: 'order', stage: 3, skill: 'grammar', words: ["haven't", 'I', 'the', 'yet', 'report', 'finished'], a: ["I haven't finished the report yet"], tr: 'Я ещё не закончила отчёт.' },
    { id: 'e8', t: 'translate', stage: 4, skill: 'writing', dir: 'to', src: 'Я работаю в этой команде с марта.', a: ["I've worked in this team since March.", 'I have worked in this team since March.', "I've been working in this team since March.", 'I have been working in this team since March.', "I've worked on this team since March.", "I've been working on this team since March."], why: 'Действие от прошлого до сейчас → Present Perfect (Continuous) + since.' },
    { id: 'e9', t: 'translate', stage: 4, skill: 'writing', dir: 'to', src: 'Ты уже ответила клиенту?', a: ['Have you replied to the client yet?', 'Have you answered the client yet?', 'Have you already replied to the client?', 'Did you reply to the client yet?', 'Have you responded to the client yet?'], why: 'Британская норма — Have you replied … yet? Американский разговорный допускает Did you reply yet?' },
    { id: 'e10', t: 'listen', stage: 2, skill: 'listening', text: "I've just had a call with the vendor. They haven't fixed the bug yet.", q: 'Что сказала говорящая?', opts: ['Поставщик уже исправил баг', 'Баг ещё не исправлен', 'Звонок будет завтра'], a: 1 },
    { id: 'e11', t: 'dictation', stage: 4, skill: 'listening', text: 'Have you ever been to Poland?' },
    { id: 'e12', t: 'speak', stage: 5, skill: 'speaking', prompt: 'Расскажи вслух (3–4 предложения): что ты уже сделала на этой неделе и что сделала вчера.', target: 'Используй и Present Perfect (this week), и Past Simple (yesterday).' },
  ],
  speaking: [
    'Tell me about something you have never done but would like to try.',
    'What has changed in your job since you started?',
    'Describe your last business trip or vacation: where did you go and what happened?',
  ],
  writing: { prompt: 'Напиши короткий статус-апдейт для команды (60–90 слов): что уже сделано (Present Perfect), что сделано вчера и когда (Past Simple), что ещё не сделано (yet).', minWords: 50 },
  feynman: 'Объясни своими словами коллеге, который путает эти времена: как понять, нужен Present Perfect или Past Simple, если в предложении нет слов-маркеров?',
  exam: [
    { id: 'x1', t: 'mcq', q: 'She ___ in London since 2019.', opts: ['lived', 'has lived', 'lives'], a: 1, why: 'since + до сейчас → PP.' },
    { id: 'x2', t: 'mcq', q: 'I ___ him at the conference last month.', opts: ['have met', 'met', 'have been meeting'], a: 1, why: 'last month → PS.' },
    { id: 'x3', t: 'mcq', q: '___ you finished the task yet?', opts: ['Did', 'Have', 'Are'], a: 1, why: 'yet + британская норма → Have.' },
    { id: 'x4', t: 'gap', q: 'Oh no! Someone ___ (eat) my lunch!', a: ['has eaten', "'s eaten"], why: 'Результат сейчас — обеда нет.' },
    { id: 'x5', t: 'gap', q: 'Leonardo da Vinci ___ (paint) the Mona Lisa.', a: ['painted'], why: 'Человек и период не связаны с настоящим.' },
    { id: 'x6', t: 'fix', q: 'I have visited Berlin in 2018.', a: ['I visited Berlin in 2018.', 'I visited Berlin in 2018'], why: 'Конкретный год → PS.' },
    { id: 'x7', t: 'mcq', q: '— How was the workshop? — It ___ really useful.', opts: ['has been', 'was', 'is being'], a: 1, why: 'Время понятно из контекста: воркшоп закончился → PS.' },
    { id: 'x8', t: 'mcq', q: 'Выбери наиболее естественный вариант (британский английский): «Я только что отправила письмо».', opts: ['I just have sent the email.', "I've just sent the email.", 'I sent just the email.'], a: 1 },
    { id: 'x9', t: 'translate', dir: 'to', src: 'Сколько встреч у тебя было сегодня? (день ещё не закончился)', a: ['How many meetings have you had today?'], why: 'Незакрытый период today → PP.' },
    { id: 'x10', t: 'translate', dir: 'to', src: 'Я никогда не работала с этим клиентом, но вчера я прочитала их документацию.', a: ["I've never worked with this client, but yesterday I read their documentation.", "I have never worked with this client, but yesterday I read their documentation.", "I've never worked with this client, but I read their documentation yesterday.", "I have never worked with this client, but I read their documentation yesterday.", "I've never worked with this client, but I read their docs yesterday."] },
  ],
  cheatsheet: `# Present Perfect vs Past Simple
**Вопрос себе:** важно «сейчас» / период открыт? → **have/has + V3**. Это история «тогда»? → **V2 / did**.

| Present Perfect | Past Simple |
|---|---|
| результат сейчас: *I've lost my keys* | закрытое время: *yesterday, in 2019, last week, ago* |
| опыт: *ever, never, before* | when-вопросы: *When did you…?* |
| новость: *has approved!* | рассказ-цепочка событий |
| открытый период: *today, this week, so far* | человек/эпоха в прошлом |
| *since / for* до сейчас | детали после новости |

**Схема:** новость (PP) → детали (PS): *I've moved! — When did you move? — In May.*

**Ошибки:** ~~have sent yesterday~~ · ~~When have you…~~ · «работаю 3 года» = *I've worked / been working for 3 years*

**US vs UK:** *Did you eat yet?* (US разг.) = *Have you eaten yet?* (UK, экзамены)`,
}

const articles: Lesson = {
  id: 'en.a1.articles1.l1', topicId: 'en.a1.articles1', lang: 'en', version: 1, source: 'authored',
  title: 'Артикли a / an / the: что знают говорящий и слушатель',
  goal: 'Понять логику артиклей через «общее знание» говорящего и слушателя и перестать ставить их наугад.',
  outcome: ['Выбираю a/an по звуку, а не по букве', 'Отличаю первое упоминание от известного предмета', 'Знаю, где артикля нет', 'Исправляю типичные ошибки русскоязычных'],
  intro: 'В русском и украинском артиклей нет, поэтому кажется, что это «украшение». На самом деле артикль сообщает слушателю: *ты понимаешь, о каком именно предмете речь, или нет?*',
  grammar: `## Логика
- **a / an** — «один из многих, какой-то, ты пока не знаешь какой». Только с **исчисляемым в единственном числе**.
- **the** — «тот самый, ты понимаешь какой»: уже упоминали, он единственный в ситуации, или уточнён.
- **нет артикля** — с неисчисляемыми и множественным числом, когда говорим «вообще»: *I like coffee. Dogs are loyal.*

## a или an — по ЗВУКУ
| an (гласный звук) | a (согласный звук) |
|---|---|
| an apple, an hour (h не читается), an MBA [эм] | a university [ju:], a user [ju:], a one-time code [w] |

## Первое и второе упоминание
*I got **an** email from a recruiter. **The** email was very short.*
Первый раз — новая информация (a), дальше — уже известная (the).

## Единственный в ситуации
*Can you close **the** door?* (в комнате одна дверь) · ***The** sun, **the** internet, **the** CEO of our company.*

## Уточнение делает предмет известным
***The** report **that you sent** was great.* (какой именно — понятно)
Но: *I need **a** report **about sales**.* (какой-то отчёт о продажах, ещё не существующий)

## Профессия и описание — a/an
*She's **a** business analyst. It's **a** great idea.* — по-русски «она аналитик», без артикля, отсюда частая ошибка ~~She is business analyst~~.

## Без артикля
- общие утверждения во мн. числе и с неисчисляемыми: *Meetings are tiring. Information is power.*
- имена, большинство стран и городов: *Poland, Kyiv* (но *the USA, the UK, the Netherlands*)
- приёмы пищи и устойчивые сочетания: *have lunch, go to work, at home, by bus*`,
  vocab: [
    { w: 'an hour', tr: 'час', note: 'h не читается → an' },
    { w: 'a university', tr: 'университет', note: 'начинается со звука [j] → a' },
    { w: 'an MBA', tr: 'степень MBA', note: 'читается [em-bi-ei] → an' },
    { w: 'a European', tr: 'европеец', note: '[jʊə] → a' },
    { w: 'the internet', tr: 'интернет', note: 'единственный → the' },
    { w: 'information', tr: 'информация', note: 'неисчисляемое: ~~an information~~, a piece of information' },
    { w: 'advice', tr: 'совет', note: 'неисчисляемое: some advice, a piece of advice' },
  ],
  examples: [
    { t: "I'm a technical writer.", tr: 'Я технический писатель.', note: 'профессия → a' },
    { t: 'There is a bug in the form. The bug appears only on iPhone.', tr: 'В форме баг. Этот баг проявляется только на iPhone.' },
    { t: 'Could you send me the link?', tr: 'Пришлёшь ссылку?', note: 'оба знаем, какую' },
    { t: 'Coffee helps me focus.', tr: 'Кофе помогает мне сосредоточиться.', note: 'вообще → без артикля' },
    { t: 'The coffee in our office is terrible.', tr: 'Кофе в нашем офисе ужасный.', note: 'уточнено → the' },
  ],
  dialogue: {
    title: 'В новом офисе',
    lines: [
      { who: 'Anna', t: 'Is there a kitchen on this floor?', tr: 'На этом этаже есть кухня?' },
      { who: 'Tom', t: 'Yes, the kitchen is next to the meeting room.', tr: 'Да, кухня рядом с переговорной.' },
      { who: 'Anna', t: 'Great. I need a coffee before the call.', tr: 'Отлично. Мне нужен кофе перед созвоном.' },
      { who: 'Tom', t: 'The coffee machine is broken, sorry. But there is a café across the street.', tr: 'Кофемашина сломана, извини. Но через дорогу есть кафе.' },
    ],
  },
  exercises: [
    { id: 'e1', t: 'mcq', stage: 1, skill: 'grammar', q: 'She has ___ MBA from Warsaw.', opts: ['a', 'an', 'the'], a: 1, why: 'MBA читается с гласного звука [em] → an.' },
    { id: 'e2', t: 'mcq', stage: 1, skill: 'grammar', q: "It's ___ useful tool.", opts: ['a', 'an', '—'], a: 0, why: 'useful начинается со звука [j] → a.' },
    { id: 'e3', t: 'mcq', stage: 2, skill: 'grammar', q: 'I read ___ article yesterday. ___ article was about AI.', opts: ['an / The', 'the / An', 'an / An'], a: 0, why: 'Первое упоминание → an, второе → the.' },
    { id: 'e4', t: 'gap', stage: 3, skill: 'grammar', q: "My sister is ___ doctor.", a: ['a'], why: 'Профессия → a.' },
    { id: 'e5', t: 'gap', stage: 3, skill: 'grammar', q: 'Can you turn off ___ light, please?', a: ['the'], why: 'Понятно, какой свет — в этой комнате.' },
    { id: 'e6', t: 'fix', stage: 3, skill: 'grammar', err: 'grammar', q: 'Can you give me an advice?', a: ['Can you give me some advice?', 'Can you give me a piece of advice?', 'Can you give me advice?'], why: 'advice — неисчисляемое, an с ним нельзя.' },
    { id: 'e7', t: 'fix', stage: 3, skill: 'grammar', err: 'grammar', q: 'I am analyst in a big company.', a: ['I am an analyst in a big company.', "I'm an analyst in a big company.", 'I am an analyst at a big company.', "I'm an analyst at a big company."], why: 'Перед профессией нужен a/an; analyst начинается с гласного звука → an.' },
    { id: 'e8', t: 'translate', stage: 4, skill: 'writing', dir: 'to', src: 'Мне нравятся собаки, но собака моего соседа очень шумная.', a: ["I like dogs, but my neighbour's dog is very noisy.", "I like dogs, but my neighbor's dog is very noisy.", "I like dogs but my neighbour's dog is very noisy.", "I like dogs but my neighbor's dog is very noisy.", "I like dogs, but my neighbour's dog is really noisy.", "I like dogs, but my neighbor's dog is really noisy."], why: 'Обобщение во мн. числе — без артикля; притяжательное заменяет артикль.' },
    { id: 'e9', t: 'listen', stage: 2, skill: 'listening', text: 'I bought a new phone. The phone has a great camera.', q: 'Сколько разных телефонов упомянуто?', opts: ['Один', 'Два'], a: 0, why: 'the phone — тот же самый телефон.' },
    { id: 'e10', t: 'speak', stage: 5, skill: 'speaking', prompt: 'Опиши вслух свою комнату или рабочее место (4–5 предложений), следи за a/an/the.' },
  ],
  speaking: ['Describe your workplace.', 'What is a good app you use every day? Why?'],
  writing: { prompt: 'Опиши (50–70 слов) свою квартиру или офис: что там есть и где. Следи за a/an/the.', minWords: 40 },
  feynman: 'Объясни своими словами, чем a отличается от the, так, чтобы понял человек, в родном языке которого артиклей нет.',
  exam: [
    { id: 'x1', t: 'mcq', q: "He's ___ honest person.", opts: ['a', 'an', 'the'], a: 1, why: 'h не читается → гласный звук.' },
    { id: 'x2', t: 'mcq', q: 'We visited ___ USA last year.', opts: ['—', 'a', 'the'], a: 2 },
    { id: 'x3', t: 'mcq', q: '___ information you gave me was wrong.', opts: ['An', 'The', '—'], a: 1, why: 'Конкретная, уточнённая информация.' },
    { id: 'x4', t: 'gap', q: 'I usually go to work by ___ bus.', a: ['—', '-', ''], why: 'by bus — устойчивое сочетание без артикля. Введи прочерк.' },
    { id: 'x5', t: 'gap', q: '___ (вообще) cats sleep a lot.', a: ['—', '-', ''], why: 'Обобщение во мн. числе. Введи прочерк.' },
    { id: 'x6', t: 'mcq', q: 'She works at ___ university in Kraków.', opts: ['an', 'a', '—'], a: 1 },
    { id: 'x7', t: 'fix', q: 'The life is short.', a: ['Life is short.', 'Life is short'], why: 'life в общем смысле — без артикля.' },
    { id: 'x8', t: 'mcq', q: 'Could you pass me ___ salt, please?', opts: ['a', 'the', '—'], a: 1, why: 'Соль на столе — понятно какая.' },
    { id: 'x9', t: 'translate', dir: 'to', src: 'Она хороший менеджер.', a: ["She's a good manager.", 'She is a good manager.'] },
    { id: 'x10', t: 'translate', dir: 'to', src: 'У меня есть идея. Идея простая.', a: ['I have an idea. The idea is simple.', "I've got an idea. The idea is simple."] },
  ],
  cheatsheet: `# Артикли за 5 минут
- **a/an** — один из многих, новое для слушателя; только исчисл. ед. ч. **an** — перед гласным *звуком*: an hour, an MBA; **a** user, a university.
- **the** — оба знаем какой: уже упоминали · единственный (the sun, the CEO) · уточнён (the report that you sent).
- **без артикля** — вообще о мн. ч./неисчисл.: *Dogs are loyal. Coffee helps.* · имена, большинство стран · *by bus, at home, have lunch, go to work*.
- Профессия: *I'm **a** writer.*
- Неисчисляемые: information, advice, news, feedback → ~~an advice~~ → *some advice / a piece of advice*.
- Притяжательное заменяет артикль: ~~the my report~~ → *my report*.`,
}

export const enLessons: Lesson[] = [ppVsPs, articles]
