import type { Lesson } from '../../core/types'

const serEstar: Lesson = {
  id: 'es.a1.ser-estar.l1', topicId: 'es.a1.ser-estar', lang: 'es', version: 1, source: 'authored',
  title: 'Ser и Estar: «что это» и «как/где это сейчас»',
  goal: 'Понять, почему в испанском два глагола «быть», и выбирать между ними по смыслу.',
  outcome: ['Использую ser для идентичности, профессии, происхождения, характеристик, времени', 'Использую estar для состояния, местоположения, результата, процесса', 'Понимаю прилагательные, меняющие смысл (ser/estar listo, aburrido)'],
  intro: 'В русском «быть» в настоящем времени обычно опускается: «Я аналитик», «Я устала», «Я в Киеве». В испанском здесь три разных случая и два глагола: *Soy analista. Estoy cansada. Estoy en Kiev.*',
  grammar: `## Спряжение (presente)
| | ser | estar |
|---|---|---|
| yo | soy | estoy |
| tú | eres | estás |
| él/ella/usted | es | está |
| nosotros | somos | estamos |
| vosotros | sois | estáis |
| ellos/ustedes | son | están |

## SER — что это такое (сущность, идентичность)
- кто/что: *Soy Karina. Es un problema.*
- профессия: *Soy escritora técnica.* (без артикля!)
- происхождение, национальность: *Soy de Ucrania.*
- характеристика, присущая предмету: *La casa es grande. Ana es simpática.*
- материал, принадлежность: *Es de madera. Es mío.*
- время, дата, цена-итог: *Son las tres. Hoy es lunes.*
- где проходит событие: *La reunión **es** en la sala 2.* (событие → ser!)

## ESTAR — как или где это сейчас
- местоположение людей и предметов: *Estoy en casa. Madrid está en España.*
- состояние, настроение: *Estoy cansada. La sopa está fría.*
- результат действия: *La puerta está cerrada.*
- процесс: *estar + gerundio*: *Estoy trabajando.*
- впечатление «сейчас выглядит/оказался»: *¡Qué guapa estás hoy!*

> Подсказка: **ser** отвечает на «что/какой по сути?», **estar** — «как/где сейчас, в каком состоянии?». Правило «постоянное vs временное» удобно, но неточно: *Está muerto* (estar — результат), *Soy joven* (ser — характеристика, хотя молодость проходит).

## Прилагательные, меняющие смысл
| ser | estar |
|---|---|
| ser listo — быть умным | estar listo — быть готовым |
| ser aburrido — быть скучным | estar aburrido — скучать |
| ser rico — быть богатым | estar rico — быть вкусным |
| ser malo — быть плохим | estar malo — болеть (Исп.) / быть испорченным |
| ser verde — быть зелёным | estar verde — быть незрелым |`,
  vocab: [
    { w: 'cansado/a', tr: 'усталый', note: 'estar' },
    { w: 'contento/a', tr: 'довольный', note: 'estar' },
    { w: 'listo/a', tr: 'умный (ser) / готовый (estar)' },
    { w: 'la reunión', tr: 'встреча, совещание', ex: 'La reunión es a las diez.' },
    { w: 'la oficina', tr: 'офис' },
    { w: 'abierto/a, cerrado/a', tr: 'открытый, закрытый', note: 'estar — результат' },
    { w: 'aburrido/a', tr: 'скучный (ser) / скучающий (estar)' },
  ],
  examples: [
    { t: 'Soy de Ucrania, pero ahora estoy en Polonia.', tr: 'Я из Украины, но сейчас в Польше.' },
    { t: 'La película es aburrida.', tr: 'Фильм скучный.' },
    { t: 'Estoy aburrida.', tr: 'Мне скучно.' },
    { t: 'El café está frío.', tr: 'Кофе остыл.' },
    { t: 'La fiesta es en mi casa.', tr: 'Вечеринка — у меня дома.', note: 'место СОБЫТИЯ → ser' },
  ],
  dialogue: {
    title: 'Первый день на курсах',
    lines: [
      { who: 'Lucía', t: 'Hola, ¿eres nueva? Soy Lucía.', tr: 'Привет, ты новенькая? Я Лусия.' },
      { who: 'Karina', t: 'Sí, soy Karina. Soy de Ucrania.', tr: 'Да, я Карина. Я из Украины.' },
      { who: 'Lucía', t: '¿Y qué tal? ¿Estás nerviosa?', tr: 'Ну как? Волнуешься?' },
      { who: 'Karina', t: 'Un poco. ¿Dónde está el aula 3?', tr: 'Немного. Где аудитория 3?' },
      { who: 'Lucía', t: 'Está al lado de la cafetería. La clase es a las diez.', tr: 'Рядом с кафетерием. Занятие в десять.' },
    ],
  },
  exercises: [
    { id: 'e1', t: 'mcq', stage: 1, skill: 'grammar', q: 'Yo ___ analista.', opts: ['soy', 'estoy'], a: 0, why: 'Профессия → ser.' },
    { id: 'e2', t: 'mcq', stage: 1, skill: 'grammar', q: 'Hoy ___ muy cansada.', opts: ['soy', 'estoy'], a: 1, why: 'Состояние → estar.' },
    { id: 'e3', t: 'mcq', stage: 2, skill: 'grammar', q: 'La reunión ___ en la sala 4.', opts: ['es', 'está'], a: 0, why: 'Место события → ser.' },
    { id: 'e4', t: 'mcq', stage: 2, skill: 'grammar', q: '«Esta paella está muy rica» означает…', opts: ['Паэлья дорогая', 'Паэлья очень вкусная', 'Паэлья богатая'], a: 1 },
    { id: 'e5', t: 'gap', stage: 3, skill: 'grammar', q: 'Madrid ___ en el centro de España.', a: ['está'], why: 'Местоположение → estar.' },
    { id: 'e6', t: 'gap', stage: 3, skill: 'grammar', q: 'Mis padres ___ ucranianos.', a: ['son'] },
    { id: 'e7', t: 'gap', stage: 3, skill: 'grammar', q: '¿Qué hora ___? — ___ las cinco.', a: ['es son', 'es / son', 'es, son'], why: 'Время → ser.' },
    { id: 'e8', t: 'fix', stage: 3, skill: 'grammar', err: 'grammar', q: 'Estoy de Kiev.', a: ['Soy de Kiev.', 'Soy de Kyiv.'], why: 'Происхождение → ser.' },
    { id: 'e9', t: 'translate', stage: 4, skill: 'writing', dir: 'to', src: 'Я готова. Магазин закрыт.', a: ['Estoy lista. La tienda está cerrada.'] },
    { id: 'e10', t: 'listen', stage: 2, skill: 'listening', text: 'Mi hermano es muy listo, pero hoy está enfermo.', q: 'Что с братом?', opts: ['Он умный, но сегодня болеет', 'Он готов и здоров', 'Он скучный'], a: 0 },
    { id: 'e11', t: 'dictation', stage: 4, skill: 'listening', text: '¿Dónde está la estación?' },
    { id: 'e12', t: 'speak', stage: 5, skill: 'speaking', prompt: 'Представься вслух: кто ты, откуда, кем работаешь (ser), где ты сейчас и как себя чувствуешь (estar).' },
  ],
  speaking: ['¿Cómo eres?', '¿Dónde estás ahora y cómo estás?'],
  writing: { prompt: 'Напиши о себе (40–60 слов): кто ты, откуда, какая ты (ser), и где ты сейчас, как себя чувствуешь (estar).', minWords: 30 },
  feynman: 'Объясни своими словами, почему «La fiesta es en mi casa», но «Mis llaves están en mi casa».',
  exam: [
    { id: 'x1', t: 'mcq', q: 'Ella ___ médica.', opts: ['es', 'está'], a: 0 },
    { id: 'x2', t: 'mcq', q: 'Nosotros ___ en el aeropuerto.', opts: ['somos', 'estamos'], a: 1 },
    { id: 'x3', t: 'mcq', q: 'La sopa ___ fría.', opts: ['es', 'está'], a: 1 },
    { id: 'x4', t: 'mcq', q: 'Hoy ___ martes.', opts: ['es', 'está'], a: 0 },
    { id: 'x5', t: 'gap', q: 'La ventana ___ abierta.', a: ['está'] },
    { id: 'x6', t: 'gap', q: 'Este libro ___ muy aburrido.', a: ['es'], why: 'Свойство книги.' },
    { id: 'x7', t: 'mcq', q: 'El concierto ___ en el estadio.', opts: ['es', 'está'], a: 0, why: 'Событие.' },
    { id: 'x8', t: 'fix', q: 'Soy muy cansada hoy.', a: ['Estoy muy cansada hoy.', 'Hoy estoy muy cansada.'] },
    { id: 'x9', t: 'translate', dir: 'to', src: 'Мы из Польши.', a: ['Somos de Polonia.'] },
    { id: 'x10', t: 'translate', dir: 'to', src: 'Ты сегодня очень красивая! (выглядишь)', a: ['¡Estás muy guapa hoy!', 'Estás muy guapa hoy', '¡Hoy estás muy guapa!', 'Hoy estás muy guapa', '¡Qué guapa estás hoy!'] },
  ],
  cheatsheet: `# Ser vs Estar
**SER — что по сути:** имя, профессия (*soy analista*), происхождение (*soy de…*), характер/свойство, материал, принадлежность, время/дата, **место события** (*la reunión es en…*).
**ESTAR — как/где сейчас:** местоположение (*está en…*), состояние/настроение, результат (*está cerrado*), *estar + gerundio*, впечатление (*¡qué guapa estás!*).

| ser | estar |
|---|---|
| listo — умный | listo — готов |
| aburrido — скучный | aburrido — скучает |
| rico — богатый | rico — вкусный |
| verde — зелёный | verde — незрелый |

Спряжение: soy eres es somos sois son · estoy estás está estamos estáis están`,
}

const porPara: Lesson = {
  id: 'es.a2.por-para.l1', topicId: 'es.a2.por-para', lang: 'es', version: 1, source: 'authored',
  title: 'Por и Para: откуда стрелка и куда она летит',
  goal: 'Различать por (причина, путь, обмен, средство) и para (цель, адресат, срок, мнение).',
  outcome: ['Выбираю por/para по направлению смысла', 'Знаю устойчивые выражения с por', 'Различаю «gracias por» и «para mí»'],
  review: '- Ser/estar\n- Предлоги a, en, de',
  intro: 'Оба часто переводятся как «для» или «за», поэтому их путают. Удобный образ: **para** — стрелка **вперёд**, к цели. **por** — то, что **стоит за** действием: причина, путь, обмен.',
  grammar: `## PARA → цель, назначение
| значение | пример |
|---|---|
| цель (para + inf.) | *Estudio español **para** viajar.* |
| адресат | *Este regalo es **para** ti.* |
| направление | *Salgo **para** Madrid.* |
| срок | *Lo necesito **para** el lunes.* |
| мнение | ***Para** mí, es fácil.* |
| сравнение с ожиданием | ***Para** ser principiante, hablas muy bien.* |

## POR ← причина, путь, обмен
| значение | пример |
|---|---|
| причина | *Gracias **por** tu ayuda. Lo hice **por** ti* (из-за тебя / ради тебя). |
| путь, через | *Paseamos **por** el parque. Pasé **por** tu casa.* |
| обмен, цена | *Lo compré **por** 20 euros. Cambio té **por** café.* |
| средство | *Hablamos **por** teléfono. Lo envío **por** correo.* |
| неточное время/период | ***por** la mañana, **por** la noche* |
| агент в пассиве | *escrito **por** Cervantes* |
| частота, скорость | *dos veces **por** semana, 100 km **por** hora* |

## Устойчивые выражения с por
*por favor, por fin, por ejemplo, por supuesto, por eso, por cierto (кстати), por lo menos*

## Самые коварные пары
- *Lo hice **para** ti* — сделала тебе (подарок для тебя). *Lo hice **por** ti* — сделала из-за тебя / вместо тебя / ради тебя.
- *Trabajo **para** una empresa alemana* (работодатель) vs *Trabajo **por** la mañana* (время).`,
  vocab: [
    { w: 'por fin', tr: 'наконец-то' },
    { w: 'por cierto', tr: 'кстати' },
    { w: 'por eso', tr: 'поэтому' },
    { w: 'para siempre', tr: 'навсегда' },
    { w: 'el plazo', tr: 'срок' },
    { w: 'cambiar', tr: 'менять, обменять' },
    { w: 'el correo', tr: 'почта, e-mail' },
  ],
  examples: [
    { t: 'Necesito el informe para el viernes.', tr: 'Мне нужен отчёт к пятнице.' },
    { t: 'Gracias por el mensaje.', tr: 'Спасибо за сообщение.' },
    { t: 'Trabajo para una empresa polaca.', tr: 'Я работаю на польскую компанию.' },
    { t: 'Te llamo por la tarde.', tr: 'Позвоню тебе днём.' },
  ],
  dialogue: {
    title: 'Подарок',
    lines: [
      { who: 'Marta', t: '¿Para quién es este libro?', tr: 'Для кого эта книга?' },
      { who: 'Karina', t: 'Es para mi hermana. Lo compré por diez euros.', tr: 'Для сестры. Купила за десять евро.' },
      { who: 'Marta', t: '¡Qué bien! ¿Se lo envías por correo?', tr: 'Здорово! Отправишь почтой?' },
      { who: 'Karina', t: 'Sí, tiene que llegar para su cumpleaños.', tr: 'Да, должна дойти к её дню рождения.' },
    ],
  },
  exercises: [
    { id: 'e1', t: 'mcq', stage: 1, skill: 'grammar', q: 'Gracias ___ todo.', opts: ['por', 'para'], a: 0, why: 'Причина благодарности → por.' },
    { id: 'e2', t: 'mcq', stage: 1, skill: 'grammar', q: 'Este café es ___ ti.', opts: ['por', 'para'], a: 1, why: 'Адресат → para.' },
    { id: 'e3', t: 'mcq', stage: 2, skill: 'grammar', q: 'Estudio español ___ trabajar en Madrid.', opts: ['por', 'para'], a: 1, why: 'Цель → para + infinitivo.' },
    { id: 'e4', t: 'gap', stage: 3, skill: 'grammar', q: 'Caminamos ___ la playa.', a: ['por'], why: 'Путь, перемещение по → por.' },
    { id: 'e5', t: 'gap', stage: 3, skill: 'grammar', q: 'Lo necesito ___ mañana.', a: ['para'], why: 'Срок → para.' },
    { id: 'e6', t: 'gap', stage: 3, skill: 'grammar', q: 'Compré el billete ___ 50 euros.', a: ['por'], why: 'Цена/обмен → por.' },
    { id: 'e7', t: 'match', stage: 2, skill: 'vocabPassive', pairs: [['por fin', 'наконец'], ['por cierto', 'кстати'], ['por eso', 'поэтому'], ['para siempre', 'навсегда']] },
    { id: 'e8', t: 'fix', stage: 3, skill: 'grammar', err: 'grammar', q: 'Trabajo por una empresa alemana.', a: ['Trabajo para una empresa alemana.'], why: 'Работодатель → para.' },
    { id: 'e9', t: 'translate', stage: 4, skill: 'writing', dir: 'to', src: 'Для меня это очень важно.', a: ['Para mí es muy importante.', 'Para mí, es muy importante.', 'Para mí esto es muy importante.', 'Para mí, esto es muy importante.'] },
    { id: 'e10', t: 'listen', stage: 2, skill: 'listening', text: 'Te llamo por la noche para hablar del proyecto.', q: 'Когда и зачем позвонят?', opts: ['Вечером, чтобы обсудить проект', 'Утром, из-за проекта', 'Ночью, для подарка'], a: 0 },
    { id: 'e11', t: 'speak', stage: 5, skill: 'speaking', prompt: 'Скажи вслух, зачем ты учишь испанский (para…), за что благодарна кому-то (gracias por…) и сколько стоила твоя последняя покупка (por…).' },
  ],
  speaking: ['¿Para qué estudias idiomas?', '¿Qué haces por la mañana?'],
  writing: { prompt: 'Напиши короткое письмо-благодарность (40–60 слов) с минимум тремя por и тремя para.', minWords: 30 },
  feynman: 'Объясни своими словами разницу между «Lo hice para ti» и «Lo hice por ti».',
  exam: [
    { id: 'x1', t: 'mcq', q: 'Salimos ___ Barcelona mañana.', opts: ['por', 'para'], a: 1 },
    { id: 'x2', t: 'mcq', q: 'Hablamos ___ teléfono.', opts: ['por', 'para'], a: 0 },
    { id: 'x3', t: 'mcq', q: 'Voy al gimnasio tres veces ___ semana.', opts: ['por', 'para'], a: 0 },
    { id: 'x4', t: 'gap', q: '___ ser extranjera, hablas muy bien.', a: ['Para'] },
    { id: 'x5', t: 'gap', q: 'El Quijote fue escrito ___ Cervantes.', a: ['por'] },
    { id: 'x6', t: 'gap', q: 'Este regalo es ___ mi madre.', a: ['para'] },
    { id: 'x7', t: 'mcq', q: 'No fui a la fiesta ___ la lluvia.', opts: ['por', 'para'], a: 0, why: 'Причина.' },
    { id: 'x8', t: 'fix', q: 'Gracias para tu ayuda.', a: ['Gracias por tu ayuda.'] },
    { id: 'x9', t: 'translate', dir: 'to', src: 'Мне это нужно к понедельнику.', a: ['Lo necesito para el lunes.', 'Necesito esto para el lunes.'] },
    { id: 'x10', t: 'translate', dir: 'to', src: 'Кстати, наконец-то пришёл ответ.', a: ['Por cierto, por fin llegó la respuesta.', 'Por cierto, por fin ha llegado la respuesta.', 'Por cierto, la respuesta llegó por fin.', 'Por cierto, por fin llegó la respuesta'] },
  ],
  cheatsheet: `# Por vs Para
**PARA →** цель (*para + inf.*), адресат (*para ti*), направление (*para Madrid*), срок (*para el lunes*), мнение (*para mí*), «для … неплохо» (*para ser principiante*).
**POR ←** причина (*gracias por*), путь (*por el parque*), обмен/цена (*por 20 €*), средство (*por teléfono*), период (*por la mañana*), агент (*escrito por*), частота (*por semana*).
**Выражения:** por favor · por fin · por ejemplo · por supuesto · por eso · por cierto · por lo menos.
**para ti** — тебе (подарок) · **por ti** — из-за/ради/вместо тебя.`,
}

export const esLessons: Lesson[] = [serEstar, porPara]
