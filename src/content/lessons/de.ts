import type { Lesson } from '../../core/types'

const gender: Lesson = {
  id: 'de.a1.gender.l1', topicId: 'de.a1.gender', lang: 'de', version: 1, source: 'authored',
  title: 'der, die, das: как запоминать род и где его можно угадать',
  goal: 'Понять систему трёх родов и научиться предсказывать род по окончанию примерно в половине случаев.',
  outcome: ['Учу слова только с артиклем', 'Знаю надёжные подсказки по окончаниям', 'Использую ein/eine и kein/keine', 'Понимаю, что род в немецком часто не совпадает с русским'],
  intro: 'Род в немецком — грамматический, он часто не совпадает с русским: *das Mädchen* (девочка) — средний род, *der Tisch* (стол) — мужской, *die Zeit* (время) — женский. Поэтому существительное запоминают **только вместе с артиклем** — как одно слово.',
  grammar: `## Три рода, три артикля
| | мужской | женский | средний | мн. число |
|---|---|---|---|---|
| определённый | **der** Tisch | **die** Lampe | **das** Buch | **die** Bücher |
| неопределённый | **ein** Tisch | **eine** Lampe | **ein** Buch | — |
| отрицательный | **kein** Tisch | **keine** Lampe | **kein** Buch | **keine** Bücher |

Во множественном числе у всех родов **die** — это облегчение.

## Надёжные подсказки (почти без исключений)
**die (женский):** -ung (die Zeitung), -heit, -keit (die Möglichkeit), -schaft (die Freundschaft), -ion (die Information), -tät (die Universität), -ik (die Musik), -ie (die Energie), -ei (die Bäckerei), -in для женщин (die Lehrerin).

**das (средний):** -chen, -lein (das Mädchen, das Fräulein — уменьшительные всегда das!), -ment (das Dokument), -um (das Museum), -tum (das Eigentum, но der Reichtum), инфинитив как существительное (das Essen, das Lernen).

**der (мужской):** -er для профессий/людей (der Lehrer), -ismus (der Tourismus), -ling (der Schmetterling), дни недели, месяцы, времена года (der Montag, der Mai, der Winter), большинство слов на -ent/-ant для людей (der Student, der Praktikant).

## Вероятные подсказки
- на **-e** — чаще всего die (die Lampe, die Woche), но есть der Name, der Junge, das Ende.
- односложные — часто der (der Tisch, der Stuhl), но das Haus, die Stadt.

## Сложные слова
Род определяет **последнее** слово: das Haus + die Tür → **die** Haustür. der Bahnhof, das Arbeitszimmer.

## Как учить
1. Слово = артикль + слово + мн. число: *der Tisch, -e*.
2. Цветовая ассоциация (синий der, красный die, зелёный das) — работает, если делать это стабильно.
3. Повторяй вслух целиком: «*die Lampe*», а не «*Lampe*».`,
  vocab: [
    { w: 'der Tisch, -e', tr: 'стол', ex: 'Der Tisch ist neu.' },
    { w: 'die Lampe, -n', tr: 'лампа', ex: 'Die Lampe ist kaputt.' },
    { w: 'das Buch, -¨er', tr: 'книга', ex: 'Das Buch ist spannend.' },
    { w: 'das Mädchen, -', tr: 'девочка', note: '-chen → всегда das' },
    { w: 'die Zeitung, -en', tr: 'газета', note: '-ung → die' },
    { w: 'die Möglichkeit, -en', tr: 'возможность', note: '-keit → die' },
    { w: 'der Lehrer, - / die Lehrerin, -nen', tr: 'учитель / учительница' },
    { w: 'das Dokument, -e', tr: 'документ', note: '-ment → das' },
    { w: 'die Wohnung, -en', tr: 'квартира' },
    { w: 'der Schlüssel, -', tr: 'ключ' },
  ],
  examples: [
    { t: 'Das ist ein Tisch. Der Tisch ist groß.', tr: 'Это стол. Стол большой.' },
    { t: 'Ich habe keine Zeit.', tr: 'У меня нет времени.', note: 'die Zeit → keine' },
    { t: 'Die Wohnung hat kein Balkon.', tr: '✗ ошибка! правильно: keinen Balkon (Akkusativ, см. следующий урок)', note: 'пример ловушки' },
    { t: 'Das Mädchen liest ein Buch.', tr: 'Девочка читает книгу.' },
  ],
  dialogue: {
    title: 'Новая квартира',
    lines: [
      { who: 'Lena', t: 'Wie ist die Wohnung?', tr: 'Как квартира?' },
      { who: 'Karina', t: 'Die Wohnung ist hell. Das Zimmer ist klein, aber die Küche ist groß.', tr: 'Квартира светлая. Комната маленькая, но кухня большая.' },
      { who: 'Lena', t: 'Gibt es einen Balkon?', tr: 'Есть балкон?' },
      { who: 'Karina', t: 'Nein, leider nicht. Aber es gibt eine Badewanne!', tr: 'Нет, к сожалению. Но есть ванна!' },
    ],
  },
  exercises: [
    { id: 'e1', t: 'mcq', stage: 1, skill: 'grammar', q: '___ Zeitung', opts: ['der', 'die', 'das'], a: 1, why: '-ung → die.' },
    { id: 'e2', t: 'mcq', stage: 1, skill: 'grammar', q: '___ Mädchen', opts: ['der', 'die', 'das'], a: 2, why: '-chen → das, даже если это девочка.' },
    { id: 'e3', t: 'mcq', stage: 1, skill: 'grammar', q: '___ Information', opts: ['der', 'die', 'das'], a: 1, why: '-ion → die.' },
    { id: 'e4', t: 'mcq', stage: 2, skill: 'grammar', q: 'Какого рода «die Haustür»?', opts: ['Средний, как das Haus', 'Женский, по последнему слову die Tür', 'Мужской'], a: 1 },
    { id: 'e5', t: 'match', stage: 2, skill: 'grammar', pairs: [['-keit', 'die'], ['-ment', 'das'], ['-ismus', 'der'], ['-lein', 'das'], ['-schaft', 'die']] },
    { id: 'e6', t: 'gap', stage: 3, skill: 'grammar', q: 'Das ist ___ Dokument. (неопределённый артикль)', a: ['ein'], why: 'das Dokument → ein.' },
    { id: 'e7', t: 'gap', stage: 3, skill: 'grammar', q: 'Ich habe ___ Zeit. (отрицание)', a: ['keine'], why: 'die Zeit → keine.' },
    { id: 'e8', t: 'gap', stage: 4, skill: 'vocabActive', q: '___ Universität ist alt.', a: ['Die', 'die'], why: '-tät → die.' },
    { id: 'e9', t: 'translate', stage: 4, skill: 'writing', dir: 'to', src: 'Квартира большая, но кухня маленькая.', a: ['Die Wohnung ist groß, aber die Küche ist klein.', 'Die Wohnung ist gross, aber die Küche ist klein.'] },
    { id: 'e10', t: 'listen', stage: 2, skill: 'listening', text: 'Das Buch ist neu, aber die Lampe ist alt.', q: 'Что старое?', opts: ['Книга', 'Лампа', 'Стол'], a: 1 },
    { id: 'e11', t: 'dictation', stage: 4, skill: 'listening', text: 'Die Zeitung liegt auf dem Tisch.' },
    { id: 'e12', t: 'speak', stage: 5, skill: 'speaking', prompt: 'Назови вслух 6 предметов вокруг тебя с артиклем (der/die/das) и скажи о каждом одно прилагательное: «Die Lampe ist hell».' },
  ],
  speaking: ['Beschreib dein Zimmer.', 'Was ist in deiner Tasche?'],
  writing: { prompt: 'Опиши свою квартиру (40–60 слов): Die Wohnung ist…, Das Zimmer…, Es gibt…', minWords: 30 },
  feynman: 'Объясни своими словами, как угадать род немецкого существительного, если ты видишь слово впервые, и почему нельзя опираться на русский род.',
  exam: [
    { id: 'x1', t: 'mcq', q: '___ Freundschaft', opts: ['der', 'die', 'das'], a: 1 },
    { id: 'x2', t: 'mcq', q: '___ Museum', opts: ['der', 'die', 'das'], a: 2 },
    { id: 'x3', t: 'mcq', q: '___ Montag', opts: ['der', 'die', 'das'], a: 0 },
    { id: 'x4', t: 'mcq', q: '___ Bücher (мн. ч.)', opts: ['der', 'die', 'das'], a: 1 },
    { id: 'x5', t: 'gap', q: '___ Lehrerin heißt Frau Weber.', a: ['Die'] },
    { id: 'x6', t: 'gap', q: 'Das ist ___ Schlüssel. (неопр.)', a: ['ein'] },
    { id: 'x7', t: 'mcq', q: '___ Essen ist fertig! (еда)', opts: ['Der', 'Die', 'Das'], a: 2, why: 'Инфинитив как существительное → das.' },
    { id: 'x8', t: 'mcq', q: 'Род слова «das Arbeitszimmer» определяется словом…', opts: ['Arbeit', 'Zimmer'], a: 1 },
    { id: 'x9', t: 'translate', dir: 'to', src: 'У меня нет книги.', a: ['Ich habe kein Buch.'] },
    { id: 'x10', t: 'translate', dir: 'to', src: 'Девочка читает газету.', a: ['Das Mädchen liest eine Zeitung.', 'Das Mädchen liest die Zeitung.'] },
  ],
  cheatsheet: `# Род: der / die / das
**Учить только с артиклем и мн. ч.:** *der Tisch, -e*.

| die | das | der |
|---|---|---|
| -ung, -heit, -keit, -schaft | -chen, -lein (всегда!) | дни, месяцы, сезоны |
| -ion, -tät, -ik, -ie, -ei | -ment, -um | -ismus, -ling |
| -in (женщины) | Inf. как сущ.: das Essen | -er (люди), -ent/-ant (люди) |
| часто на -e | | часто односложные |

**Сложные слова:** род по последнему: die Haus**tür**.
**Мн. ч.:** всегда die. **ein/eine/ein → kein/keine/kein** (мн.: keine).`,
}

const akk: Lesson = {
  id: 'de.a1.akkusativ.l1', topicId: 'de.a1.akkusativ', lang: 'de', version: 1, source: 'authored',
  title: 'Аккузатив: меняется только мужской род',
  goal: 'Научиться ставить существительное в винительный падеж после глаголов действия и es gibt.',
  outcome: ['Знаю, что меняется только der → den / ein → einen', 'Использую es gibt + Akkusativ', 'Узнаю частые глаголы с Akkusativ', 'Ставлю местоимения mich/dich/ihn'],
  review: '- der/die/das и ein/eine/ein (урок о роде)\n- Порядок слов: глагол на втором месте',
  intro: 'Хорошая новость: в аккузативе меняется **только мужской род**. Женский, средний и множественное число выглядят так же, как в именительном.',
  grammar: `## Что такое Akkusativ
Это прямое дополнение — ответ на вопрос **wen? was?** (кого? что?): *Ich sehe **den Mann**. Ich kaufe **einen Kaffee**.*

## Таблица
| | Nominativ | Akkusativ |
|---|---|---|
| m | **der / ein / kein / mein** | **den / einen / keinen / meinen** |
| f | die / eine | die / eine |
| n | das / ein | das / ein |
| pl | die / — / keine | die / — / keine |

## Когда нужен
1. **Прямое дополнение** после большинства глаголов: haben, brauchen, kaufen, sehen, suchen, finden, möchten, lesen, essen, trinken, besuchen, lieben, kennen.
2. **es gibt** всегда + Akkusativ: *Es gibt **einen** Park.*
3. **Предлоги** durch, für, gegen, ohne, um (запомнить: *DOGFU*): *für **den** Chef, ohne **einen** Plan*.

## Порядок слов не определяет падеж
В немецком дополнение может стоять первым: ***Den** Kaffee trinke ich ohne Zucker.* Падеж показывает артикль, а не место. Поэтому *Den Hund beißt der Mann* = «Мужчина кусает собаку».

## Местоимения
| ich | du | er | sie | es | wir | ihr | sie/Sie |
|---|---|---|---|---|---|---|---|
| mich | dich | **ihn** | sie | es | uns | euch | sie/Sie |

## Типичные ошибки
- ~~Ich habe ein Bruder~~ → *Ich habe **einen** Bruder.*
- ~~Es gibt ein Supermarkt~~ → *Es gibt **einen** Supermarkt.*
- после **sein** и **werden** Akkusativ НЕ нужен: *Das ist **ein** Hund* (Nominativ).`,
  vocab: [
    { w: 'brauchen', tr: 'нуждаться, нужно', ex: 'Ich brauche einen Termin.', exTr: 'Мне нужна запись (встреча).' },
    { w: 'suchen', tr: 'искать', ex: 'Ich suche den Schlüssel.' },
    { w: 'besuchen', tr: 'посещать, навещать', ex: 'Wir besuchen den Kunden.' },
    { w: 'der Termin, -e', tr: 'встреча, запись (к врачу)' },
    { w: 'der Kaffee', tr: 'кофе' },
    { w: 'der Bruder, -¨', tr: 'брат' },
    { w: 'es gibt + Akk.', tr: 'есть, имеется' },
    { w: 'für / ohne / gegen / durch / um', tr: 'для / без / против / через / вокруг, в (время)' },
  ],
  examples: [
    { t: 'Ich möchte einen Kaffee, bitte.', tr: 'Мне кофе, пожалуйста.' },
    { t: 'Kennst du den neuen Kollegen?', tr: 'Ты знаешь нового коллегу?' },
    { t: 'Das Geschenk ist für meinen Vater.', tr: 'Подарок для моего отца.' },
    { t: 'Ich sehe ihn morgen.', tr: 'Я увижу его завтра.' },
  ],
  dialogue: {
    title: 'В кафе',
    lines: [
      { who: 'Kellner', t: 'Was möchten Sie?', tr: 'Что желаете?' },
      { who: 'Karina', t: 'Ich nehme einen Cappuccino und einen Apfelkuchen.', tr: 'Я возьму капучино и яблочный пирог.' },
      { who: 'Kellner', t: 'Mit oder ohne Sahne?', tr: 'Со сливками или без?' },
      { who: 'Karina', t: 'Ohne Sahne, bitte. Haben Sie auch einen Tisch draußen?', tr: 'Без сливок, пожалуйста. А у вас есть столик на улице?' },
    ],
  },
  exercises: [
    { id: 'e1', t: 'mcq', stage: 1, skill: 'grammar', q: 'Ich habe ___ Bruder.', opts: ['ein', 'einen', 'eine'], a: 1, why: 'der Bruder → Akk. einen.' },
    { id: 'e2', t: 'mcq', stage: 1, skill: 'grammar', q: 'Ich kaufe ___ Lampe.', opts: ['einen', 'eine', 'ein'], a: 1, why: 'Женский род в Akk. не меняется.' },
    { id: 'e3', t: 'mcq', stage: 2, skill: 'grammar', q: 'Den Hund sieht die Frau. — Кто кого видит?', opts: ['Собака видит женщину', 'Женщина видит собаку'], a: 1, why: 'den = Akkusativ → собака — объект.' },
    { id: 'e4', t: 'gap', stage: 3, skill: 'grammar', q: 'Es gibt ___ Supermarkt hier. (неопр.)', a: ['einen'], why: 'es gibt + Akk.; der Supermarkt → einen.' },
    { id: 'e5', t: 'gap', stage: 3, skill: 'grammar', q: 'Das Geschenk ist für ___ Chef. (опр.)', a: ['den'], why: 'für + Akk.' },
    { id: 'e6', t: 'gap', stage: 3, skill: 'grammar', q: 'Kennst du Thomas? — Ja, ich kenne ___ gut.', a: ['ihn'] },
    { id: 'e7', t: 'fix', stage: 3, skill: 'grammar', err: 'grammar', q: 'Ich brauche ein Termin.', a: ['Ich brauche einen Termin.'], why: 'der Termin → einen.' },
    { id: 'e8', t: 'mcq', stage: 2, skill: 'grammar', q: 'Где Akkusativ НЕ нужен?', opts: ['Ich sehe ___ Hund.', 'Das ist ___ Hund.', 'Ich suche ___ Hund.'], a: 1, why: 'После sein — Nominativ: Das ist ein Hund.' },
    { id: 'e9', t: 'translate', stage: 4, skill: 'writing', dir: 'to', src: 'Мне нужен новый ноутбук. (der Laptop)', a: ['Ich brauche einen neuen Laptop.'], why: 'einen + прилагательное -en в мужском Akk. (подробнее — в теме о прилагательных).' },
    { id: 'e10', t: 'order', stage: 3, skill: 'grammar', words: ['Kaffee', 'ich', 'ohne', 'trinke', 'Zucker', 'den'], a: ['Den Kaffee trinke ich ohne Zucker', 'Ich trinke den Kaffee ohne Zucker'] },
    { id: 'e11', t: 'listen', stage: 2, skill: 'listening', text: 'Ich suche einen Parkplatz, aber es gibt keinen.', q: 'В чём проблема?', opts: ['Нет парковки', 'Нет кофе', 'Нет ключа'], a: 0 },
    { id: 'e12', t: 'speak', stage: 5, skill: 'speaking', prompt: 'Закажи вслух в кафе 2–3 вещи и спроси, есть ли столик (Ich möchte einen…, Haben Sie einen…?).' },
  ],
  speaking: ['Was brauchst du für die Arbeit?', 'Was gibt es in deiner Stadt?'],
  writing: { prompt: 'Напиши 5–7 предложений: что есть в твоём городе (Es gibt einen/eine/ein…) и что тебе нужно купить.', minWords: 35 },
  feynman: 'Объясни своими словами, почему «Den Hund sieht die Frau» означает, что женщина видит собаку, а не наоборот.',
  exam: [
    { id: 'x1', t: 'mcq', q: 'Ich sehe ___ Mann.', opts: ['der', 'den', 'dem'], a: 1 },
    { id: 'x2', t: 'mcq', q: 'Wir besuchen ___ Museum.', opts: ['den', 'das', 'die'], a: 1 },
    { id: 'x3', t: 'gap', q: 'Ich habe ___ Auto. (отрицание; das Auto)', a: ['kein'] },
    { id: 'x4', t: 'gap', q: 'Ich habe ___ Hund. (отрицание; der Hund)', a: ['keinen'] },
    { id: 'x5', t: 'gap', q: 'Der Kaffee ist für ___. (меня)', a: ['mich'] },
    { id: 'x6', t: 'mcq', q: 'Es gibt ___ Problem.', opts: ['einen', 'ein', 'eine'], a: 1, why: 'das Problem.' },
    { id: 'x7', t: 'fix', q: 'Ich suche mein Schlüssel.', a: ['Ich suche meinen Schlüssel.'] },
    { id: 'x8', t: 'mcq', q: 'Kennst du die Kollegin? — Ja, ich kenne ___.', opts: ['ihn', 'sie', 'ihr'], a: 1 },
    { id: 'x9', t: 'translate', dir: 'to', src: 'Я иду без зонта. (der Regenschirm)', a: ['Ich gehe ohne Regenschirm.', 'Ich gehe ohne einen Regenschirm.', 'Ich gehe ohne meinen Regenschirm.'] },
    { id: 'x10', t: 'translate', dir: 'to', src: 'В городе есть большой парк.', a: ['Es gibt einen großen Park in der Stadt.', 'In der Stadt gibt es einen großen Park.', 'Es gibt einen grossen Park in der Stadt.', 'In der Stadt gibt es einen grossen Park.'] },
  ],
  cheatsheet: `# Akkusativ
**Вопрос:** wen? was? · меняется **только m:** der→**den**, ein→**einen**, kein→**keinen**, mein→**meinen**.
f/n/pl — как в Nominativ.

**Когда:** прямое дополнение (haben, brauchen, kaufen, sehen, suchen, kennen, möchten…) · **es gibt** · предлоги **durch, für, gegen, ohne, um**.
**Не нужен:** после sein/werden: *Das ist ein Hund.*
**Местоимения:** mich, dich, **ihn**, sie, es, uns, euch, sie/Sie.
**Порядок слов свободнее:** *Den Kaffee trinke ich…* — падеж виден по артиклю.`,
}

export const deLessons: Lesson[] = [gender, akk]
