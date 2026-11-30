import type { Lesson } from '../../core/types'

const cases: Lesson = {
  id: 'pl.a1.cases.l1', topicId: 'pl.a1.cases', lang: 'pl', version: 1, source: 'authored',
  title: 'Падежи: карта польской системы для русско- и украиноязычных',
  goal: 'Увидеть всю систему из семи падежей, понять, что совпадает с русским и украинским, и где ловушки.',
  outcome: ['Знаю семь падежей и их вопросы', 'Понимаю, где польский похож на украинский (звательный падеж)', 'Знаю три главных отличия от русского', 'Узнаю падеж по вопросу'],
  intro: 'Носителю русского или украинского повезло: польские падежи устроены почти так же. Но совпадение коварно — несколько правил отличаются, и именно там появляются ошибки «из родного языка».',
  grammar: `## Семь падежей (в польском порядке)
| Польский | Вопросы | Русский аналог | Пример |
|---|---|---|---|
| **Mianownik** (M.) | kto? co? | именительный | To jest **kawa**. |
| **Dopełniacz** (D.) | kogo? czego? | родительный | Nie ma **kawy**. |
| **Celownik** (C.) | komu? czemu? | дательный | Daję **mamie** kwiaty. |
| **Biernik** (B.) | kogo? co? | винительный | Piję **kawę**. |
| **Narzędnik** (N.) | (z) kim? (z) czym? | творительный | Piję kawę **z mlekiem**. |
| **Miejscownik** (Ms.) | o kim? o czym? | предложный | Myślę **o kawie**. |
| **Wołacz** (W.) | o! (обращение) | — (есть в украинском) | **Mamo!** **Pani Anno!** |

## Что совпадает
- Логика вопросов и большинства предлогов: *do* + D. (до/в), *z* + N. (с), *o* + Ms. (о).
- Различие места и направления: *w domu* (Ms., где?) vs *idę **w** góry / **na** pocztę* (B., куда?) — как «в доме» и «в горы».

## Главные отличия от русского
1. **Отрицание → всегда dopełniacz.** *Mam kota → Nie mam **kota**. Lubię kawę → Nie lubię **kawy**.* В русском «не люблю кофе» допускает винительный; в польском — нет.
2. **być + narzędnik** для профессии и роли: *Jestem **analityczką**. On jest **lekarzem**.* (по-русски «я аналитик» — именительный).
3. **Wołacz** — отдельная форма обращения, как в украинском: *Kasiu! Panie Tomaszu! Mamo!* В письмах: *Szanowna Pani **Anno**,*
4. **Названия падежей** «местный» (miejscownik) = наш предложный; он всегда с предлогом.

## Что отличается от украинского
Украинский тоже имеет кличний відмінок и похожие окончания, но **управление** глаголов иногда другое: *dziękować **komu**? za **co**?* (как укр. «дякувати кому»), но *pytać **o** coś* (спрашивать о чём-то, Biernik!).

## Как учить
Не учи таблицы целиком — учи **по одному падежу в типичных ситуациях**: Biernik — «что я хочу/покупаю», Dopełniacz — «чего нет», Miejscownik — «где я».`,
  vocab: [
    { w: 'kawa', tr: 'кофе (ж. р.!)', note: 'kawa → kawę (B.) → kawy (D.)' },
    { w: 'mleko', tr: 'молоко', note: 'z mlekiem (N.)' },
    { w: 'nie ma + D.', tr: 'нет (чего-то/кого-то)', ex: 'Nie ma czasu.', exTr: 'Нет времени.' },
    { w: 'myśleć o + Ms.', tr: 'думать о' },
    { w: 'dziękować + C.', tr: 'благодарить кого', ex: 'Dziękuję pani.' },
    { w: 'pytać o + B.', tr: 'спрашивать о', note: 'управление отличается от русского', ex: 'Pytam o drogę.' },
  ],
  examples: [
    { t: 'Nie lubię kawy bez mleka.', tr: 'Не люблю кофе без молока.', note: 'отрицание → D.; bez + D.' },
    { t: 'Jestem tłumaczką.', tr: 'Я переводчица.', note: 'być + N.' },
    { t: 'Pani Anno, dzień dobry!', tr: 'Пани Анна, добрый день!', note: 'wołacz' },
    { t: 'Mieszkam w Krakowie.', tr: 'Я живу в Кракове.', note: 'w + Ms.' },
  ],
  dialogue: {
    title: 'В кофейне',
    lines: [
      { who: 'Barista', t: 'Dzień dobry! Co dla pani?', tr: 'Добрый день! Что для вас?' },
      { who: 'Karina', t: 'Poproszę kawę z mlekiem.', tr: 'Кофе с молоком, пожалуйста.' },
      { who: 'Barista', t: 'Niestety, nie ma mleka krowiego. Może być owsiane?', tr: 'К сожалению, коровьего молока нет. Подойдёт овсяное?' },
      { who: 'Karina', t: 'Tak, może być. Dziękuję panu!', tr: 'Да, подойдёт. Спасибо вам!' },
    ],
  },
  exercises: [
    { id: 'e1', t: 'match', stage: 1, skill: 'grammar', pairs: [['Mianownik', 'kto? co?'], ['Dopełniacz', 'kogo? czego?'], ['Celownik', 'komu? czemu?'], ['Narzędnik', 'z kim? z czym?'], ['Miejscownik', 'o kim? o czym?']] },
    { id: 'e2', t: 'mcq', stage: 1, skill: 'grammar', q: 'Nie mam ___. (czas)', opts: ['czas', 'czasu', 'czasem'], a: 1, why: 'Отрицание → dopełniacz.' },
    { id: 'e3', t: 'mcq', stage: 2, skill: 'grammar', q: 'Как правильно: «Я менеджер»?', opts: ['Jestem menedżer.', 'Jestem menedżerem.', 'Jestem menedżera.'], a: 1, why: 'być + narzędnik.' },
    { id: 'e4', t: 'mcq', stage: 2, skill: 'grammar', q: 'Какой падеж в «Mamo, chodź tutaj!»?', opts: ['Mianownik', 'Wołacz', 'Biernik'], a: 1 },
    { id: 'e5', t: 'gap', stage: 3, skill: 'grammar', q: 'Nie lubię ___ . (kawa)', a: ['kawy'] },
    { id: 'e6', t: 'gap', stage: 3, skill: 'grammar', q: 'Piję herbatę z ___ . (cytryna)', a: ['cytryną'], why: 'z + narzędnik: cytryną (с носовым ą).' },
    { id: 'e7', t: 'fix', stage: 3, skill: 'grammar', err: 'langMix', q: 'Nie lubię kawę.', a: ['Nie lubię kawy.'], why: 'После отрицания — только dopełniacz (калька с русского «не люблю кофе/кашу»).' },
    { id: 'e8', t: 'translate', stage: 4, skill: 'writing', dir: 'to', src: 'Я студентка, живу в Варшаве.', a: ['Jestem studentką, mieszkam w Warszawie.', 'Jestem studentką i mieszkam w Warszawie.'] },
    { id: 'e9', t: 'listen', stage: 2, skill: 'listening', text: 'Nie ma mleka, ale jest sok.', q: 'Чего нет?', opts: ['Сока', 'Молока', 'Кофе'], a: 1 },
    { id: 'e10', t: 'speak', stage: 5, skill: 'speaking', prompt: 'Скажи вслух: кем ты работаешь (Jestem…+N.), чего у тебя сейчас нет (Nie mam…+D.), о чём ты думаешь (Myślę o…+Ms.).' },
  ],
  speaking: ['Kim jesteś z zawodu?', 'Czego nie lubisz?'],
  writing: { prompt: 'Напиши 5 предложений о себе, используя минимум 4 разных падежа, и подпиши в скобках, какой падеж.', minWords: 25 },
  feynman: 'Объясни своими словами три главных отличия польских падежей от русских.',
  exam: [
    { id: 'x1', t: 'mcq', q: 'Сколько падежей в польском?', opts: ['6', '7', '8'], a: 1 },
    { id: 'x2', t: 'mcq', q: 'Miejscownik — это аналог…', opts: ['именительного', 'предложного', 'дательного'], a: 1 },
    { id: 'x3', t: 'mcq', q: 'Nie mam ___ . (brat)', opts: ['brat', 'brata', 'bratem'], a: 1 },
    { id: 'x4', t: 'mcq', q: 'On jest ___ . (lekarz)', opts: ['lekarz', 'lekarzem', 'lekarza'], a: 1 },
    { id: 'x5', t: 'gap', q: 'Myślę o ___ . (praca)', a: ['pracy'] },
    { id: 'x6', t: 'mcq', q: 'Обращение к пани Анне в письме:', opts: ['Szanowna Pani Anna,', 'Szanowna Pani Anno,', 'Szanowna Pani Annę,'], a: 1 },
    { id: 'x7', t: 'fix', q: 'Nie widzę twój samochód.', a: ['Nie widzę twojego samochodu.'], why: 'Отрицание → D.' },
    { id: 'x8', t: 'mcq', q: 'Pytam ___ drogę.', opts: ['o', 'na', 'do'], a: 0, why: 'pytać o + B.' },
    { id: 'x9', t: 'translate', dir: 'to', src: 'У меня нет времени.', a: ['Nie mam czasu.'] },
    { id: 'x10', t: 'translate', dir: 'to', src: 'Она учительница.', a: ['Ona jest nauczycielką.', 'Jest nauczycielką.'] },
  ],
  cheatsheet: `# Падежи польского
M. kto/co · D. kogo/czego · C. komu/czemu · B. kogo/co · N. z kim/czym · Ms. o kim/czym (всегда с предлогом) · W. обращение.
**3 отличия от русского:**
1. **Отрицание → D.:** *Nie lubię kawy. Nie mam kota.*
2. **być + N.:** *Jestem analityczką.*
3. **Wołacz:** *Mamo! Pani Anno! Panie Tomaszu!*
**Место vs направление:** *w domu* (Ms.) · *w góry / na pocztę* (B.).
**Управление-ловушки:** *pytać o + B.*, *dziękować + C.*`,
}

const biernik: Lesson = {
  id: 'pl.a1.biernik.l1', topicId: 'pl.a1.biernik', lang: 'pl', version: 1, source: 'authored',
  title: 'Biernik: что я вижу, люблю и покупаю',
  goal: 'Образовывать винительный падеж существительных и прилагательных в единственном числе.',
  outcome: ['Женский род: -a → -ę, прилагательные → -ą', 'Мужской одушевлённый = dopełniacz (-a)', 'Мужской неодушевлённый и средний не меняются', 'Знаю частые глаголы и предлоги с B.'],
  review: '- Род существительных\n- Отрицание требует dopełniacza',
  intro: 'Biernik почти как наш винительный, а ловушка — в окончаниях: польское *-ę* на конце читается почти как *[е]*, а у прилагательных женского рода появляется носовое *-ą*.',
  grammar: `## Существительные (ед. ч.)
| Род | Mianownik | Biernik | Правило |
|---|---|---|---|
| ж. на -a | kaw**a**, mam**a** | kaw**ę**, mam**ę** | -a → -ę |
| ж. на -i | pan**i** | pani**ą** | -i → -ą |
| ж. на согласный | noc, rzecz | noc, rzecz | без изменений |
| м. одушевлённый | brat, kot, pies | brat**a**, kot**a**, **psa** | = dopełniacz (-a) |
| м. на -a (kolega) | koleg**a** | koleg**ę** | как женский |
| м. неодушевлённый | dom, komputer | dom, komputer | = mianownik |
| ср. | okno, dziecko | okno, dziecko | = mianownik |

## Прилагательные
| | M. | B. |
|---|---|---|
| ж. | now**a** kawa | now**ą** kaw**ę** |
| м. одуш. | now**y** kolega | now**ego** koleg**ę** |
| м. неодуш. | now**y** dom | now**y** dom |
| ср. | now**e** okno | now**e** okno |

## Местоимения
mnie · cię/ciebie · **go**/jego (его) · **ją** (её) · je (средний) · nas · was

## Когда нужен Biernik
- прямое дополнение: *mieć, lubić, kochać, kupić, widzieć, znać, czytać, pić, jeść, prosić*: ***Poproszę** kawę.*
- направление с *w / na*: *Jadę **na** wycieczkę. Idę **w** góry.*
- *przez* + B.: *przez tydzień, przez okno*
- **дни недели:** ***w** poniedziałek, **w** sobotę*
- *na* + B. о сроке: *na tydzień, na jutro*

## Внимание
**После отрицания Biernik заменяется на dopełniacz:** *Mam psa → Nie mam psa* (здесь совпадает), но *Piję kawę → Nie piję **kawy**.*`,
  vocab: [
    { w: 'poprosić / poproszę', tr: 'попросить / пожалуйста, дайте (в заказе)', ex: 'Poproszę wodę.' },
    { w: 'herbata', tr: 'чай' },
    { w: 'woda', tr: 'вода' },
    { w: 'kolega / koleżanka', tr: 'коллега, приятель / -ница' },
    { w: 'pies (psa)', tr: 'собака (м. р.!)', note: 'беглое e: pies → psa' },
    { w: 'książka', tr: 'книга' },
    { w: 'sobota', tr: 'суббота', note: 'w sobotę' },
  ],
  examples: [
    { t: 'Poproszę zieloną herbatę.', tr: 'Зелёный чай, пожалуйста.' },
    { t: 'Mam starszego brata.', tr: 'У меня есть старший брат.', note: 'м. одуш. → -ego, -a' },
    { t: 'Czytam ciekawą książkę.', tr: 'Читаю интересную книгу.' },
    { t: 'W sobotę idę na koncert.', tr: 'В субботу иду на концерт.' },
  ],
  dialogue: {
    title: 'В магазине',
    lines: [
      { who: 'Sprzedawca', t: 'Słucham panią?', tr: 'Слушаю вас?' },
      { who: 'Karina', t: 'Poproszę wodę i jedną bułkę.', tr: 'Воду и одну булочку, пожалуйста.' },
      { who: 'Sprzedawca', t: 'Wodę gazowaną czy niegazowaną?', tr: 'Газированную или без газа?' },
      { who: 'Karina', t: 'Niegazowaną. Ma pan też dzisiejszą gazetę?', tr: 'Без газа. А сегодняшняя газета у вас есть?' },
    ],
  },
  exercises: [
    { id: 'e1', t: 'mcq', stage: 1, skill: 'grammar', q: 'Piję ___ . (kawa)', opts: ['kawa', 'kawę', 'kawy'], a: 1 },
    { id: 'e2', t: 'mcq', stage: 1, skill: 'grammar', q: 'Mam ___ . (kot)', opts: ['kot', 'kota', 'kotem'], a: 1, why: 'Мужской одушевлённый → -a.' },
    { id: 'e3', t: 'mcq', stage: 1, skill: 'grammar', q: 'Kupuję ___ . (komputer)', opts: ['komputer', 'komputera', 'komputerę'], a: 0, why: 'Мужской неодушевлённый не меняется.' },
    { id: 'e4', t: 'gap', stage: 3, skill: 'grammar', q: 'Poproszę ___ ___ . (zimna woda)', a: ['zimną wodę'] },
    { id: 'e5', t: 'gap', stage: 3, skill: 'grammar', q: 'Znam ___ ___ . (nowy kolega)', a: ['nowego kolegę'] },
    { id: 'e6', t: 'gap', stage: 3, skill: 'grammar', q: 'Idę na koncert w ___ . (sobota)', a: ['sobotę'] },
    { id: 'e7', t: 'gap', stage: 3, skill: 'grammar', q: 'Widzisz Annę? — Tak, widzę ___ .', a: ['ją'] },
    { id: 'e8', t: 'fix', stage: 3, skill: 'grammar', err: 'grammar', q: 'Mam pies.', a: ['Mam psa.'], why: 'Одушевлённый мужской → psa (беглое e).' },
    { id: 'e9', t: 'translate', stage: 4, skill: 'writing', dir: 'to', src: 'Я читаю интересную книгу.', a: ['Czytam ciekawą książkę.', 'Czytam interesującą książkę.'] },
    { id: 'e10', t: 'dictation', stage: 4, skill: 'listening', text: 'Poproszę kawę z mlekiem.' },
    { id: 'e11', t: 'speak', stage: 5, skill: 'speaking', prompt: 'Сделай вслух заказ в кафе из 3 позиций с прилагательными (Poproszę dużą kawę…).' },
  ],
  speaking: ['Co lubisz jeść na śniadanie?', 'Co robisz w sobotę?'],
  writing: { prompt: 'Напиши список покупок в форме просьбы (5–7 позиций с прилагательными): Poproszę…', minWords: 20 },
  feynman: 'Объясни своими словами, почему «Mam kota», но «Mam dom», и почему «Nie piję kawy», а не «Nie piję kawę».',
  exam: [
    { id: 'x1', t: 'mcq', q: 'Kocham ___ . (mama)', opts: ['mama', 'mamę', 'mamy'], a: 1 },
    { id: 'x2', t: 'mcq', q: 'Mam ___ . (brat)', opts: ['brat', 'brata', 'bratę'], a: 1 },
    { id: 'x3', t: 'mcq', q: 'Widzę ___ . (okno)', opts: ['okno', 'okna', 'oknę'], a: 0 },
    { id: 'x4', t: 'gap', q: 'Czytam ___ gazetę. (dzisiejsza)', a: ['dzisiejszą'] },
    { id: 'x5', t: 'gap', q: 'Pozdrów ___ ode mnie. (pani Ewa)', a: ['panią Ewę'] },
    { id: 'x6', t: 'mcq', q: 'Znasz Tomka? — Tak, znam ___ .', opts: ['ją', 'go', 'je'], a: 1 },
    { id: 'x7', t: 'fix', q: 'Nie piję herbatę.', a: ['Nie piję herbaty.'] },
    { id: 'x8', t: 'mcq', q: '___ poniedziałek mam spotkanie.', opts: ['W', 'Na', 'O'], a: 0 },
    { id: 'x9', t: 'translate', dir: 'to', src: 'Я покупаю новый телефон.', a: ['Kupuję nowy telefon.'] },
    { id: 'x10', t: 'translate', dir: 'to', src: 'У меня есть младшая сестра.', a: ['Mam młodszą siostrę.'] },
  ],
  cheatsheet: `# Biernik (ед. ч.)
ж. **-a → -ę** (kawę), **-i → -ą** (panią), прил. **-ą** (nową kawę)
м. одуш. **= D.: -a**, прил. **-ego** (nowego kolegę, psa)
м. неодуш. и ср. — **без изменений** (nowy dom, nowe okno)
Местоимения: mnie, cię, **go**, **ją**, je, nas, was.
**Когда:** прямое доп. (mieć, lubić, kupić, widzieć, prosić…) · *w/na* куда · *przez* · **w poniedziałek/sobotę** · *na tydzień*.
**Отрицание → D.:** *Nie piję kawy.*`,
}

export const plLessons: Lesson[] = [cases, biernik]
