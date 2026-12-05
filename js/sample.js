/* Plotweave Studio — demo and blank projects */
(function () {
  'use strict';

  function node(id, type, title, x, y, data) {
    return { id: id, type: type, title: title, x: x, y: y, data: data || {} };
  }

  function edge(id, from, fromPort, to) {
    return { id: id, from: from, fromPort: fromPort, to: to, toPort: 'in' };
  }

  function demoRu() {
    const now = new Date().toISOString();

    return {
      meta: {
        name: 'Тени над Вересковьем',
        author: '',
        description: 'Небольшой квест для демонстрации возможностей студии: ветвления, условия, переменные и финалы.',
        createdAt: now,
        updatedAt: now,
        format: 'plotweave-project',
        version: 2
      },
      graph: {
        viewport: { x: 40, y: 35, zoom: 0.62 },
        nodes: [
          node('start', 'start', 'Начало истории', 40, 560, {
            text: 'Странник приходит в Вересковье на закате. У него нет имени — только плащ, посох и любопытство.'
          }),
          node('scene-tavern', 'scene', 'Таверна «Три ворона»', 320, 540, {
            text: 'Дверь открывается с протяжным скрипом. Внутри пахнет дымом, мёдом и мокрой шерстью. За стойкой — женщина с сединой в волосах, а у камина дремлет старый пёс.\n\n— Путник? Садись. Ночь сегодня не для дорог.'
          }),
          node('choice-tavern', 'choice', 'Первый выбор', 620, 500, {
            prompt: 'Что сделает странник?',
            options: [
              { id: 'talk', label: 'Поговорить с трактирщицей', condition: '' },
              { id: 'square', label: 'Выйти на ночную площадь', condition: '' },
              { id: 'amulet', label: 'Спросить об амулете', condition: 'hasAmulet' }
            ]
          }),
          node('scene-innkeeper', 'scene', 'Знакомство с Марой', 960, 220, {
            text: '— Мара, — представляется она и ставит перед гостем кружку. — Держи. За счёт дома.\n\nОна смотрит внимательно, будто уже видела этот плащ. Или будто ждала его.'
          }),
          node('choice-innkeeper', 'choice', 'Разговор у стойки', 1300, 200, {
            prompt: 'Чем закончится разговор?',
            options: [
              { id: 'pay', label: 'Снять комнату за 5 золота', condition: 'gold >= 5' },
              { id: 'amulet', label: 'Попросить серебряный амулет', condition: '' },
              { id: 'leave', label: 'Вернуться на площадь', condition: '' }
            ]
          }),
          node('action-pay', 'action', 'Оплата ночлега', 1640, 380, {
            note: 'Ночлег даёт передышку и немного репутации.',
            assignments: [
              { variable: 'gold', op: '-=', value: '5' },
              { variable: 'reputation', op: '+=', value: '1' }
            ]
          }),
          node('action-amulet', 'action', 'Получить амулет', 1640, 80, {
            note: 'Амулет открывает скрытую ветку видения.',
            assignments: [
              { variable: 'hasAmulet', op: '=', value: 'true' },
              { variable: 'courage', op: '+=', value: '1' }
            ]
          }),
          node('condition-amulet', 'condition', 'Проверка амулета', 1980, 80, {
            expression: 'hasAmulet',
            trueLabel: 'Амулет при нём',
            falseLabel: 'Амулета нет'
          }),
          node('scene-vision', 'scene', 'Видение на холме', 1980, 360, {
            text: 'Амулет вспыхивает холодным светом. На миг странник видит караван, уходящий в туман, и женщину, которая держит фонарь.\n\n— Ты опоздал на три зимы, — говорит она голосом Мары. — Но ещё можешь успеть.'
          }),
          node('end-vision', 'end', 'Финал: Дорога в туман', 2320, 80, {
            outcome: 'Странник выходит из таверны до рассвета. Амулет греет ладонь, а дорога сама стелется под ноги.\n\nИстория только начинается.'
          }),
          node('scene-square', 'scene', 'Ночная площадь', 960, 840, {
            text: 'Площадь пуста. Фонари качаются на ветру, и тени вереска ползут по камням, как живые.\n\nГде-то далеко, за холмами, звенит колокол. Один удар. Потом ещё один.'
          }),
          node('choice-square', 'choice', 'Под ветром', 1300, 820, {
            prompt: 'Куда идти дальше?',
            options: [
              { id: 'return', label: 'Вернуться в таверну', condition: '' },
              { id: 'stay', label: 'Остаться и слушать ветер', condition: '' }
            ]
          }),
          node('scene-amulet', 'scene', 'Амулет в таверне', 960, 540, {
            text: 'Мара долго молчит, разглядывая серебряную подвеску.\n\n— Значит, ты всё-таки дошёл. — Она снимает с шеи цепочку. — Возьми. И не спрашивай, откуда я знаю твоё имя.'
          }),
          node('end-rest', 'end', 'Финал: Тёплый сон', 1980, 720, {
            outcome: 'Странник засыпает под шум дождя. Утром его ждёт горячий хлеб, новости и путь, который ещё можно выбрать.\n\nИногда передышка — тоже победа.'
          }),
          node('end-wind', 'end', 'Финал: Голос вереска', 1640, 820, {
            outcome: 'Ветер стихает. В тишине странник слышит собственный голос — будто кто-то другой произносит его имя.\n\nОн остаётся на площади до рассвета. И вереск запоминает его.'
          }),
          node('note-1', 'note', 'Подсказка дизайнера', 320, 160, {
            text: 'Условия на выборах проверяются в плейтесте. Например, «Снять комнату» доступно только при gold >= 5.\n\nВернитесь в таверну из любой ветки — цикл в схеме допустим.'
          })
        ],
        edges: [
          edge('e1', 'start', 'start', 'scene-tavern'),
          edge('e2', 'scene-tavern', 'next', 'choice-tavern'),
          edge('e3', 'choice-tavern', 'talk', 'scene-innkeeper'),
          edge('e4', 'choice-tavern', 'square', 'scene-square'),
          edge('e5', 'choice-tavern', 'amulet', 'scene-amulet'),
          edge('e6', 'scene-innkeeper', 'next', 'choice-innkeeper'),
          edge('e7', 'choice-innkeeper', 'pay', 'action-pay'),
          edge('e8', 'choice-innkeeper', 'amulet', 'action-amulet'),
          edge('e9', 'choice-innkeeper', 'leave', 'scene-square'),
          edge('e10', 'action-pay', 'next', 'end-rest'),
          edge('e11', 'action-amulet', 'next', 'condition-amulet'),
          edge('e12', 'condition-amulet', 'true', 'scene-vision'),
          edge('e13', 'condition-amulet', 'false', 'scene-square'),
          edge('e14', 'scene-square', 'next', 'choice-square'),
          edge('e15', 'choice-square', 'return', 'scene-tavern'),
          edge('e16', 'choice-square', 'stay', 'end-wind'),
          edge('e17', 'scene-vision', 'next', 'end-vision'),
          edge('e18', 'scene-amulet', 'next', 'end-vision')
        ]
      },
      variables: [
        { id: 'var-gold', name: 'gold', type: 'number', default: 15, description: 'Золото в кошеле странника.' },
        { id: 'var-courage', name: 'courage', type: 'number', default: 0, description: 'Решимость героя. Растёт при рискованных поступках.' },
        { id: 'var-amulet', name: 'hasAmulet', type: 'boolean', default: false, description: 'Есть ли у героя серебряный амулет.' },
        { id: 'var-reputation', name: 'reputation', type: 'number', default: 0, description: 'Отношение жителей Вересковья к герою.' }
      ],
      entries: [
        { id: 'entry-mara', type: 'Персонаж', name: 'Мара', tags: 'трактирщица, союзник, тайна', description: 'Хозяйка таверны «Три ворона». Знает больше, чем говорит. Связана с пропавшим караваном и амулетом.' },
        { id: 'entry-amulet', type: 'Предмет', name: 'Серебряный амулет', tags: 'сюжетный, магия', description: 'Тонкая подвеска с изображением вереска. Показывает видения тому, кто его носит.' },
        { id: 'entry-heath', type: 'Локация', name: 'Вересковье', tags: 'деревня, ночь, туман', description: 'Небольшое поселение на холмах. Днём — пастбища и рынок, ночью — пустая площадь и звон колокола.' },
        { id: 'entry-caravan', type: 'Квест', name: 'Пропавший караван', tags: 'основная линия, тайна', description: 'Три года назад караван ушёл в туман и не вернулся. Мара была среди тех, кто его провожал.' },
        { id: 'entry-dog', type: 'Персонаж', name: 'Старый пёс', tags: 'таверна, атмосфера', description: 'Спит у камина и просыпается только когда кто-то врёт. Хороший индикатор для игрока.' }
      ],
      docs: [
        {
          id: 'doc-concept',
          title: 'Концепция',
          updatedAt: now,
          body: '# Тени над Вересковьем\n\nКороткий мистический квест о страннике, который приходит в деревню на краю вересковых холмов.\n\n## Обещание игроку\n\n- Атмосфера тихой северной сказки.\n- Выбор без «правильных» ответов.\n- Одна ночь, три финала, несколько скрытых деталей.\n\n## Структура\n\nИстория начинается в таверне и расходится на три ветки:\n\n1. **Разговор с Марой** — ночлег или амулет.\n2. **Ночная площадь** — возвращение или голос вереска.\n3. **Скрытая ветка амулета** — видение и дорога в туман.\n\n> Главный принцип: каждый финал должен быть честным завершением выбора, а не наказанием за него.\n\n## Следующие шаги\n\n- [ ] Прописать реплики Мары для повторных визитов.\n- [ ] Добавить переменную `fear` и проверки на неё.\n- [ ] Описать звуковое сопровождение площади.'
        },
        {
          id: 'doc-schema',
          title: 'Как читать схему',
          updatedAt: now,
          body: '## Типы узлов\n\n| Тип | Роль |\n| --- | --- |\n| **Старт** | Точка входа. Должна быть одна. |\n| **Сцена** | Текст, атмосфера, реплики. |\n| **Выбор** | Варианты действий. У каждого — свой порт и условие. |\n| **Условие** | Автоматически выбирает ветку «Да» или «Нет». |\n| **Действие** | Меняет переменные: `gold -= 5`, `hasAmulet = true`. |\n| **Событие** | Игромеханическое событие или триггер. |\n| **Финал** | Конец ветки. |\n| **Заметка** | Комментарий на схеме, не участвует в плейтесте. |\n\n## Связи\n\nТяните от правого порта к левому. У одного выхода может быть только одна связь; у входа — сколько угодно. Чтобы удалить связь, кликните по ней и нажмите `Delete`.\n\n## Горячие клавиши\n\n- `Delete` — удалить выбранное.\n- `Ctrl+Z` / `Ctrl+Y` — отмена и повтор.\n- `F` — вписать схему в экран.\n- `+` / `−` — масштаб.'
        },
        {
          id: 'doc-vars',
          title: 'Переменные и условия',
          updatedAt: now,
          body: '## Зачем нужны переменные\n\nПеременные описывают состояние мира и героя. Они живут в разделе **База данных → Переменные** и доступны в условиях и действиях.\n\n## Типы\n\n- **Число** — золото, здоровье, репутация.\n- **Строка** — имя, фракция, выбранный путь.\n- **Булево** — флаги: `hasAmulet`, `metMara`.\n\n## Операторы\n\n| Оператор | Значение |\n| --- | --- |\n| `==` `!=` | равно / не равно |\n| `>` `<` `>=` `<=` | сравнения |\n| `&&` `||` `!` | и / или / не |\n| `+ - * /` | арифметика |\n\nПример условия:\n\n```\ngold >= 5 && !hasAmulet\n```\n\nПример действия:\n\n```\ncourage += 1\n```\n\n> Если условие пустое, оно считается выполненным.\n\nОшибки в выражениях видны в разделе **Проверка** и в плейтесте — там же показывается, какая именно переменная неизвестна.'
        }
      ]
    };
  }

  function demoEn() {
    const now = new Date().toISOString();

    return {
      meta: {
        name: 'Shadows over Heathermoor',
        author: '',
        description: 'A short quest showing what the studio can do: branches, conditions, variables and endings.',
        createdAt: now,
        updatedAt: now,
        format: 'plotweave-project',
        version: 2
      },
      graph: {
        viewport: { x: 40, y: 35, zoom: 0.62 },
        nodes: [
          node('start', 'start', 'Story beginning', 40, 560, {
            text: 'A wanderer reaches Heathermoor at sunset. They have no name — only a cloak, a staff and curiosity.'
          }),
          node('scene-tavern', 'scene', 'The Three Ravens', 320, 540, {
            text: 'The door opens with a long creak. Inside it smells of smoke, honey and wet wool. A grey-haired woman stands behind the bar, and an old dog dozes by the fire.\n\n— A traveller? Sit down. Tonight is not a night for roads.'
          }),
          node('choice-tavern', 'choice', 'First choice', 620, 500, {
            prompt: 'What will the wanderer do?',
            options: [
              { id: 'talk', label: 'Talk to the innkeeper', condition: '' },
              { id: 'square', label: 'Step out into the night square', condition: '' },
              { id: 'amulet', label: 'Ask about the amulet', condition: 'hasAmulet' }
            ]
          }),
          node('scene-innkeeper', 'scene', 'Meeting Mara', 960, 220, {
            text: '— Mara, — she says, setting a mug in front of the guest. — Here. On the house.\n\nShe watches closely, as if she has seen this cloak before. Or as if she has been waiting for it.'
          }),
          node('choice-innkeeper', 'choice', 'At the bar', 1300, 200, {
            prompt: 'How will the conversation end?',
            options: [
              { id: 'pay', label: 'Rent a room for 5 gold', condition: 'gold >= 5' },
              { id: 'amulet', label: 'Ask for the silver amulet', condition: '' },
              { id: 'leave', label: 'Return to the square', condition: '' }
            ]
          }),
          node('action-pay', 'action', 'Paying for the night', 1640, 380, {
            note: 'A night of rest restores the wanderer and earns a little reputation.',
            assignments: [
              { variable: 'gold', op: '-=', value: '5' },
              { variable: 'reputation', op: '+=', value: '1' }
            ]
          }),
          node('action-amulet', 'action', 'Receiving the amulet', 1640, 80, {
            note: 'The amulet unlocks the hidden vision branch.',
            assignments: [
              { variable: 'hasAmulet', op: '=', value: 'true' },
              { variable: 'courage', op: '+=', value: '1' }
            ]
          }),
          node('condition-amulet', 'condition', 'Amulet check', 1980, 80, {
            expression: 'hasAmulet',
            trueLabel: 'The amulet is with them',
            falseLabel: 'No amulet'
          }),
          node('scene-vision', 'scene', 'Vision on the hill', 1980, 360, {
            text: 'The amulet flares with cold light. For a moment the wanderer sees a caravan disappearing into the mist, and a woman holding a lantern.\n\n— You are three winters late, — she says in Mara\'s voice. — But you can still make it.'
          }),
          node('end-vision', 'end', 'Ending: The road into mist', 2320, 80, {
            outcome: 'The wanderer leaves the tavern before dawn. The amulet warms their palm, and the road unrolls beneath their feet.\n\nThe story is only beginning.'
          }),
          node('scene-square', 'scene', 'Night square', 960, 840, {
            text: 'The square is empty. Lanterns sway in the wind, and the shadows of heather crawl over the stones like living things.\n\nSomewhere beyond the hills a bell rings. One strike. Then another.'
          }),
          node('choice-square', 'choice', 'Under the wind', 1300, 820, {
            prompt: 'Where to go next?',
            options: [
              { id: 'return', label: 'Return to the tavern', condition: '' },
              { id: 'stay', label: 'Stay and listen to the wind', condition: '' }
            ]
          }),
          node('scene-amulet', 'scene', 'The amulet in the tavern', 960, 540, {
            text: 'Mara is silent for a long time, studying the silver pendant.\n\n— So you made it after all. — She takes the chain from her neck. — Take it. And do not ask how I know your name.'
          }),
          node('end-rest', 'end', 'Ending: A warm sleep', 1980, 720, {
            outcome: 'The wanderer falls asleep to the sound of rain. In the morning there is warm bread, news and a road still waiting to be chosen.\n\nSometimes a rest is a victory too.'
          }),
          node('end-wind', 'end', 'Ending: The voice of heather', 1640, 820, {
            outcome: 'The wind falls. In the silence the wanderer hears their own voice — as if someone else is speaking their name.\n\nThey stay in the square until dawn. And the heather remembers them.'
          }),
          node('note-1', 'note', 'Designer note', 320, 160, {
            text: 'Choice conditions are checked during playtest. For example, Rent a room is available only when gold >= 5.\n\nYou can return to the tavern from any branch — cycles in the graph are allowed.'
          })
        ],
        edges: [
          edge('e1', 'start', 'start', 'scene-tavern'),
          edge('e2', 'scene-tavern', 'next', 'choice-tavern'),
          edge('e3', 'choice-tavern', 'talk', 'scene-innkeeper'),
          edge('e4', 'choice-tavern', 'square', 'scene-square'),
          edge('e5', 'choice-tavern', 'amulet', 'scene-amulet'),
          edge('e6', 'scene-innkeeper', 'next', 'choice-innkeeper'),
          edge('e7', 'choice-innkeeper', 'pay', 'action-pay'),
          edge('e8', 'choice-innkeeper', 'amulet', 'action-amulet'),
          edge('e9', 'choice-innkeeper', 'leave', 'scene-square'),
          edge('e10', 'action-pay', 'next', 'end-rest'),
          edge('e11', 'action-amulet', 'next', 'condition-amulet'),
          edge('e12', 'condition-amulet', 'true', 'scene-vision'),
          edge('e13', 'condition-amulet', 'false', 'scene-square'),
          edge('e14', 'scene-square', 'next', 'choice-square'),
          edge('e15', 'choice-square', 'return', 'scene-tavern'),
          edge('e16', 'choice-square', 'stay', 'end-wind'),
          edge('e17', 'scene-vision', 'next', 'end-vision'),
          edge('e18', 'scene-amulet', 'next', 'end-vision')
        ]
      },
      variables: [
        { id: 'var-gold', name: 'gold', type: 'number', default: 15, description: 'Gold in the wanderer\'s purse.' },
        { id: 'var-courage', name: 'courage', type: 'number', default: 0, description: 'The hero\'s resolve. Grows with risky decisions.' },
        { id: 'var-amulet', name: 'hasAmulet', type: 'boolean', default: false, description: 'Whether the hero carries the silver amulet.' },
        { id: 'var-reputation', name: 'reputation', type: 'number', default: 0, description: 'How the people of Heathermoor feel about the hero.' }
      ],
      entries: [
        { id: 'entry-mara', type: 'Персонаж', name: 'Mara', tags: 'innkeeper, ally, secret', description: 'Owner of The Three Ravens. She knows more than she says. Connected to the missing caravan and the amulet.' },
        { id: 'entry-amulet', type: 'Предмет', name: 'Silver amulet', tags: 'story item, magic', description: 'A thin pendant bearing a sprig of heather. It shows visions to the one who wears it.' },
        { id: 'entry-heath', type: 'Локация', name: 'Heathermoor', tags: 'village, night, mist', description: 'A small settlement on the hills. Pastures and a market by day; an empty square and a bell by night.' },
        { id: 'entry-caravan', type: 'Квест', name: 'The missing caravan', tags: 'main line, mystery', description: 'Three years ago a caravan walked into the mist and never returned. Mara was among those who saw it off.' },
        { id: 'entry-dog', type: 'Персонаж', name: 'The old dog', tags: 'tavern, atmosphere', description: 'Sleeps by the fire and wakes only when someone lies. A useful indicator for the player.' }
      ],
      docs: [
        {
          id: 'doc-concept',
          title: 'Concept',
          updatedAt: now,
          body: '# Shadows over Heathermoor\n\nA short mystery quest about a wanderer who arrives in a village at the edge of the heather hills.\n\n## Player promise\n\n- The atmosphere of a quiet northern fairy tale.\n- Choices without “correct” answers.\n- One night, three endings, several hidden details.\n\n## Structure\n\nThe story begins in the tavern and branches three ways:\n\n1. **Talking to Mara** — a room for the night or the amulet.\n2. **The night square** — return or the voice of the heather.\n3. **The hidden amulet branch** — a vision and the road into mist.\n\n> Main principle: every ending should honestly conclude a choice, not punish it.\n\n## Next steps\n\n- [ ] Write Mara\'s lines for repeat visits.\n- [ ] Add a `fear` variable and checks for it.\n- [ ] Describe the square\'s sound design.'
        },
        {
          id: 'doc-schema',
          title: 'How to read the graph',
          updatedAt: now,
          body: '## Node types\n\n| Type | Role |\n| --- | --- |\n| **Start** | Entry point. There should be one. |\n| **Scene** | Text, atmosphere, dialogue. |\n| **Choice** | Player actions. Each has its own port and condition. |\n| **Condition** | Automatically picks the Yes or No branch. |\n| **Action** | Changes variables: `gold -= 5`, `hasAmulet = true`. |\n| **Event** | A game mechanic or trigger. |\n| **Ending** | End of a branch. |\n| **Note** | A canvas comment, not used in playtests. |\n\n## Links\n\nDrag from the right port to the left one. An output can have only one link; an input can have many. To delete a link, click it and press `Delete`.\n\n## Keyboard shortcuts\n\n- `Delete` — delete the selection.\n- `Ctrl+Z` / `Ctrl+Y` — undo and redo.\n- `F` — fit the graph.\n- `+` / `−` — zoom.'
        },
        {
          id: 'doc-vars',
          title: 'Variables and conditions',
          updatedAt: now,
          body: '## Why variables matter\n\nVariables describe the state of the world and the hero. They live in **Database → Variables** and are available in conditions and actions.\n\n## Types\n\n- **Number** — gold, health, reputation.\n- **String** — name, faction, chosen path.\n- **Boolean** — flags: `hasAmulet`, `metMara`.\n\n## Operators\n\n| Operator | Meaning |\n| --- | --- |\n| `==` `!=` | equal / not equal |\n| `>` `<` `>=` `<=` | comparisons |\n| `&&` `||` `!` | and / or / not |\n| `+ - * /` | arithmetic |\n\nExample condition:\n\n```\ngold >= 5 && !hasAmulet\n```\n\nExample action:\n\n```\ncourage += 1\n```\n\n> An empty condition is considered met.\n\nExpression errors appear in **Validate** and in the playtest, along with the exact unknown variable.'
        }
      ]
    };
  }

  function blank(language) {
    const en = language === 'en';
    const now = new Date().toISOString();
    return {
      meta: {
        name: I18n.t('create.defaultName'),
        author: '',
        description: '',
        createdAt: now,
        updatedAt: now,
        format: 'plotweave-project',
        version: 2
      },
      graph: {
        viewport: { x: 80, y: 60, zoom: 1 },
        nodes: [
          node('start', 'start', I18n.t('node.start.title'), 120, 260, {
            text: I18n.t('node.startText')
          }),
          node('note-start', 'note', en ? 'Where to begin' : 'С чего начать', 480, 220, {
            text: en
              ? '1. Add a scene from the left panel.\n2. Connect the Start port to the scene input.\n3. Fill in the text in the inspector on the right.\n4. Run the playtest.'
              : '1. Добавьте сцену из панели слева.\n2. Соедините порт «Старт» с входом сцены.\n3. Заполните текст в инспекторе справа.\n4. Запустите плейтест.'
          })
        ],
        edges: []
      },
      variables: [
        { id: 'var-gold', name: 'gold', type: 'number', default: 0, description: en ? 'Project currency.' : 'Валюта проекта.' }
      ],
      entries: [],
      docs: [
        {
          id: 'doc-concept',
          title: en ? 'Concept' : 'Концепция',
          updatedAt: now,
          body: en
            ? '# Concept\n\nDescribe the game idea, the player promise and the key mechanics here.\n\n## Player promise\n\n- \n\n## Core mechanics\n\n- '
            : '# Концепция\n\nОпишите здесь идею игры, обещание игроку и ключевые механики.\n\n## Обещание игроку\n\n- \n\n## Основные механики\n\n- '
        }
      ]
    };
  }

  function demo(language) {
    return language === 'ru' ? demoRu() : demoEn();
  }

  window.Sample = { demo: demo, blank: blank };
})();
