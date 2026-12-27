# Пакетный перевод частых значений (T9.11)

**Статус:** выполнен 2026-12-27 в локальной базе (повторный контрольный запуск после рефакторинга добавил ещё одно значение); в боевую (Neon) переводы попадут при деплое блока T9.7–T9.11 (`docs/deploy.md`, раздел 2).

## 1. Итог

| | |
| --- | --- |
| Модель | `gpt-6-luna` (`OPENAI_MODEL_FREE`), промпт `translate_meanings-v1` |
| Область | значения без русского перевода у слов с `frequency_rank` ≤ 5 000 и три главных значения 300 фразовых глаголов (ADR-030) |
| Значений в области | 22 247 (пробный прогон на 100, затем полный на 22 147) |
| Переведено | 22 231 (99,9%), 44 532 перевода в `translation` с `source = ai` |
| Осталось без перевода | 16 значений (раздел 3) |
| Значений с русским переводом во всём словаре | 42 493 → 64 724 из 172 908 (24,6% → 37,4%) |
| Главные значения фразовых глаголов без перевода | 0 |
| Токены полного прогона (принятые ответы) | 1 483 136 входных, 466 939 выходных |
| Стоимость | около 0,41 USD при цене 0,10 / 0,50 USD за млн токенов: 0,40 по принятым ответам четырёх запусков и 0,016 по отклонённым ответам первого запуска; отклонённые ответы повторных запусков в лог не сохранены (единицы центов) |
| Время | полный прогон около 11 минут, 8 параллельных запросов |
| Оценка до запуска | 0,47 USD (1,59 млн входных, 0,62 млн выходных токенов); расход вышел меньше |

## 2. Как шёл прогон

1. Пробный: `--limit 100`, 57 запросов, 100 из 100 значений переведено, 0,003 USD. Оценка выхода по токенам была занижена в 2,3 раза (1 200 против 2 770), константа в `bulk_translation.py` исправлена по замеру.
2. Полный: 4 132 запроса, 21 745 из 22 147 значений. Проверка отклонила ответы на 44 запроса даже после повтора (119 отклонённых вызовов на 4 088 принятых, около 3%).
3. Повторный запуск (берёт только недостающее): 143 из 402 значений, 29 запросов снова отклонены.
4. Причина отказов: проверка допускает в переводе только русский текст без латиницы и скобок, а у технических значений латиница нужна по смыслу: команда `cat`, манёвр PIT, размер S, буква j, мессенджер AOL, BLAST. Один такой перевод отклонял ответ на весь запрос, вместе с хорошими значениями того же слова (`off`, `man`, `way`).
5. Исправление в скрипте: отклонённый запрос из нескольких значений повторяется по одному значению. Правило проверки (общее с приложением) не менялось. Третий запуск: 242 из 259 значений переведено.

## 3. Что осталось без перевода

16 значений, все технические или с символами: `cat` (команда Unix, 2 значения), `j` (3), `small` (размер), `try` (блок кода), `male` (бактерия с F-фактором), `split`, `aim` (AOL Messenger), `CATS`, `printed` (3D), `blast`, `pit` (манёвр), `ABC`, `robot` (4chan). Для приложения это небольшая потеря: ни одно из них не главное значение фразового глагола, это редкие технические и служебные значения. Если понадобится, правило «без латиницы» можно смягчить для технических терминов отдельным решением (не делаю).

## 4. Качество (мой просмотр 100 переводов)

- Выборка детерминирована (`ORDER BY md5(meaning.id)`), только переводы этого прогона; 97 слов и 3 фразовых глагола (у фразовых глаголов около 900 значений из 22 тысяч).
- По моему просмотру: подавляющее большинство верно по смыслу значения, сомнительных 6 (⚠: №7, 9, 19, 45, 82, 95: слишком описательно или неточно) и 1 неверное (№53: `miller` как ночная бабочка рода Acronicta переведена «моль»; это совка).
- Метрики эксплуатации: 27 889 из 44 532 переводов однословные; 189 длиннее 40 символов (описательные для редких значений); 7 переводов содержат знак ударения (`труба́ч`); у 3 815 значений единственный перевод.
- **Проверка владельцем:** выборка ниже, 100 строк; ⚠ помечены мои сомнения. Достаточно пройти по ним и по 10–20 любым другим.

## 5. Выборка для проверки

| № | Слово (часть речи, номер значения) | Значение | Перевод |
| --- | --- | --- | --- |
| 1 | posting (noun, №3) | the process of transferring financial transaction data from a journal (chronological record) to the  | перенос проводок; разноска по главной книге |
| 2 | if (conj, №8) | While; used to introduce a contrast. | тогда как; в то время как |
| 3 | influence (verb, №8) | To exert, make use of one's influence. | оказывать влияние; воздействовать |
| 4 | ac (noun, №2) | alicyclic | алициклическое соединение; алициклик |
| 5 | go through (verb, №1, фразовый) | To travel from one end of something to the other. | пройти через; пересечь |
| 6 | top (noun, №7) | The first half of an inning, during which the home team fields and the visiting team bats. | верхняя половина иннинга |
| 7 ⚠ | local (adj, №6) | Satisfied by every finitely generated subgroup. | локально удовлетворяющийся |
| 8 | black (verb, №17) | To make black; to blacken. | чернить; делать чёрным |
| 9 ⚠ | American (adj, №11) | Of, from, or pertaining to British North America. | британско-североамериканский; относящийся к британской северной америке |
| 10 | pair (noun, №2) | One of the constituent items that make up a pair. | один из пары; предмет из пары |
| 11 | jury (noun, №3) | The audience attending the first night of a performance, whose reaction may determine whether it suc | публика на премьере; зрители первого показа |
| 12 | yard (verb, №8) | To move a yard at a time, as opposed to inching along. | двигаться по ярду за раз |
| 13 | serious (adv, №5) | seriously, in a serious manner (most often heard in take or mean serious) | серьёзно |
| 14 | bed (verb, №9) | To go to bed; to put oneself to sleep. | ложиться спать; отправляться спать |
| 15 | between (noun, №8) | A kind of needle, shorter than a sharp, with a small rounded eye, used for making fine stitches on h | портновская игла; игла для шитья плотных тканей |
| 16 | bunch (noun, №8) | The reserve yarn on the filling bobbin to allow continuous weaving between the time of indication fr | запасная пряжа; резервная нить |
| 17 | history (noun, №4) | A set of events involving an entity. | история; жизненный путь |
| 18 | background (verb, №13) | To increase the weight and immunity of (a calf) by feeding with forage and grains, as an intermediat | откармливать; доращивать на пастбище |
| 19 ⚠ | perfect (verb, №13) | To take an action, usually the filing of a document in the correct venue, that secures a legal right | совершить действие для закрепления юридического права; подать документ в надлежащую инстанцию |
| 20 | clear (adv, №11) | Free (or separate) from others. | в стороне; отдельно |
| 21 | record (verb, №14) | To repeat; to practice. | повторять; репетировать |
| 22 | distinct (adj, №4) | Separate in place; not conjunct or united; with from. | отдельный; раздельный; обособленный |
| 23 | classical (adj, №3) | Describing Western music and musicians of the late 18th and early 19th centuries. | классический |
| 24 | ghost (adj, №9) | In the form be ghost: not present or involved; absent, gone. | отсутствующий; пропавший; не участвующий |
| 25 | hole (verb, №12) | To drive into a hole, as an animal, or a billiard ball or golf ball. | загонять в лунку; загонять в отверстие |
| 26 | terrorism (noun, №3) | The use of intimidation or bullying tactics. | запугивание; террор |
| 27 | rose (verb, №9) | To perfume, as with roses. | душить ароматом роз |
| 28 | stay out (verb, №2, фразовый) | To avoid going into a place. | не входить; держаться подальше |
| 29 | lead (noun, №12) | The act of leading or conducting; guidance; direction, course | руководство; направление |
| 30 | headquarters (noun, №3) | A place of concentrated activity or influence. | центр деятельности; штаб-квартира; центр влияния |
| 31 | liberal (noun, №10) | A supporter of any of several liberal parties. | либерал; сторонник либеральной партии |
| 32 | default (verb, №9) | To fail to appear and answer a summons and complaint. | не явиться в суд по повестке; не ответить на иск |
| 33 | exclusive (adj, №7) | Having a romantic or sexual relationship with one another, to the exclusion of others. | исключительно друг с другом; моногамный |
| 34 | prior (noun, №7) | A previous arrest or criminal conviction on someone's criminal record. | предыдущая судимость; прежний арест |
| 35 | frame (noun, №16) | A complete game of snooker, from break-off until all the balls (or as many as necessary to win) have | фрейм; партия в снукер |
| 36 | secure (verb, №12) | To get possession of; to make oneself secure of; to acquire certainly. | завладеть; приобрести; обеспечить себе |
| 37 | suppose (verb, №5) | To require to exist or to be true; to imply by the laws of thought or of nature. | предполагать; требовать; подразумевать |
| 38 | mass (noun, №2) | Precious metal, especially gold or silver. | драгоценный металл; золото или серебро |
| 39 | kick (noun, №8) | The action of swinging a foot or leg. | пинок; удар ногой |
| 40 | little (noun, №16) | The participant who acts out the younger role. | участник в роли младшего |
| 41 | grades (noun, №1) | Grammar school, primary school, or the years of school prior to high school. | младшие классы; начальная школа |
| 42 | defence (noun, №7) | Prohibition; a prohibitory ordinance. | запрет; запретительное постановление |
| 43 | island (noun, №7) | A bench, counter, etc., that is not connected to a wall or other furniture and which can be used fro | островная стойка; отдельно стоящая стойка |
| 44 | offering (noun, №4) | A contribution given at a religious service. | пожертвование; приношение |
| 45 ⚠ | a (adv, №25) | All. | всё; полностью; совсем |
| 46 | pen (noun, №10) | Penalty. | штраф; наказание |
| 47 | guard (noun, №7) | A watchchain. | часовая цепочка |
| 48 | transfer (verb, №5) | To arrange for something to belong to or be officially controlled by somebody else. | передавать; переоформлять |
| 49 | code (verb, №12) | To encode a protein. | кодировать; задавать кодирование белка |
| 50 | party (noun, №5) | A political group considered as a formal whole, usually organized on a national basis, which contest | партия; политическая партия |
| 51 | female (noun, №7) | A human of feminine gender; a girl or woman. | женщина; девушка |
| 52 | growing (noun, №1) | Growth; increase. | рост; увеличение |
| 53 ⚠ | miller (noun, №3) | Any of several moths that have powdery wings, especially Acronicta leporina and moths of the genus A | моль |
| 54 | medal (verb, №4) | To win a medal. | завоевать медаль; получить медаль |
| 55 | married (noun, №3) | A married person. | женатый человек; замужняя женщина |
| 56 | Italian (noun, №8) | Ellipsis of Italian vermouth, a dark-colored sweet or mildly bitter vermouth. | итальянский вермут |
| 57 | wire (verb, №11) | To equip with wires for use with electricity. | оснащать электропроводкой; проводить провода |
| 58 | like (verb, №6) | To want, desire. See also would like. | хотеть; желать |
| 59 | bob (verb, №12) | To bobsleigh. | кататься на бобслее |
| 60 | no (prep, №16) | Like. | как; подобно |
| 61 | rape (noun, №13) | Haste; precipitancy; a precipitate course. | спешка; поспешность |
| 62 | dramatic (adj, №3) | Having a powerful, expressive singing voice. | сильный; выразительный |
| 63 | rock (verb, №6) | To sway one's body as a stim. | раскачиваться; покачиваться |
| 64 | cause (noun, №6) | A suit or action in court; any legal process by which a party endeavors to obtain his claim, or what | иск; судебное дело; судебный процесс |
| 65 | covering (noun, №3) | A collection of sets U_i such that their union contains U; such a collection with the additional pro | покрытие |
| 66 | close (noun, №10) | The manner of shutting; the union of parts; junction. | закрытие; стык |
| 67 | bright (adj, №4) | Of a place: not dark; well-lit. | светлый; хорошо освещённый |
| 68 | mess (verb, №5) | To make soiled by defecating. | испачкать испражнениями; обгадить |
| 69 | supposed (adj, №2) | Only used in supposed to | должен; полагается; предполагается |
| 70 | cable (noun, №2) | An assembly of two or more cable-laid ropes. | кабельный канат; трос |
| 71 | galaxy (noun, №4) | Any print or pattern reminiscent of a galaxy, generally consisting of blending, semiopaque patches o | галактический принт; галактический узор |
| 72 | go around (verb, №2, фразовый) | To visit (a place) or with (somebody). | обходить; навещать |
| 73 | miller (noun, №6) | A moth. | моль |
| 74 | object (noun, №7) | An instance of one of the two kinds of entities that form a category, the other kind being the arrow | объект |
| 75 | punch (verb, №5) | To herd (cattle) as a cowboy. | пасти скот; гонять скот |
| 76 | professional (noun, №2) | A white-collar worker, especially one with a specialized, high-earning job such as a doctor or engin | специалист; профессионал |
| 77 | attorney (noun, №6) | An attorney tree (Clusia spp.) | клюзия |
| 78 | gen (adv, №12) | Clipping of genuinely. | действительно; по-настоящему |
| 79 | organic (noun, №11) | A living organism, as opposed to a robot or hologram. | живой организм; органическое существо |
| 80 | serial (adj, №4) | Of or relating to a grammatical aspect relating to an action that is habitual and ongoing. | обозначающий привычное действие; длительно-привычный |
| 81 | protest (verb, №3) | To object to. | возражать; протестовать |
| 82 ⚠ | trump (noun, №11) | A trumpet. | труба; труба́ч |
| 83 | method (noun, №3) | A technique for acting based on the ideas articulated by Konstantin Stanislavski and focusing on aut | метод; система станиславского |
| 84 | rugby (noun, №5) | Rubber cement, contact cement; commonly associated with solvent abuse, as it is often used as an inh | резиновый клей; контактный клей |
| 85 | each (adv, №3) | Individually; separately; used in a sentence with a plural subject to indicate that the action or st | каждый по отдельности; порознь; отдельно |
| 86 | rare (adj, №4) | Good; enjoyable. | прекрасный; замечательный; приятный |
| 87 | trouble (verb, №13) | To take pains (to do something); to bother. | утруждаться; беспокоиться; затрудняться |
| 88 | grounds (noun, №2) | The collective land areas that compose a larger area. | территория; земельные угодья |
| 89 | tail (noun, №14) | Limitation of inheritance to certain heirs. | ограничение наследования определёнными наследниками |
| 90 | woman (noun, №6) | A female attendant or servant. | служанка; прислужница |
| 91 | random (noun, №6) | A frame for composing type. | наборная рама |
| 92 | lead (adj, №17) | Main, principal, primary, first, chief, foremost. | главный; основной; первостепенный |
| 93 | fellow (verb, №12) | To associate or join (oneself, someone, or something) with another in companionship or a partnership | объединять; сводить в пару; соединять |
| 94 | railroad (verb, №10) | To manipulate and hasten a procedure, as of formal approval of a law or resolution. | проталкивать; ускоренно проводить |
| 95 ⚠ | h (num, №2) | The eighth numeral symbol of the English alphabet, called aitch and written in the Latin script. | восьмёрка |
| 96 | shut (noun, №19) | A narrow alley or passage acting as a short cut through the buildings between two streets. | проходной переулок; короткий проход |
| 97 | vary (verb, №7) | To embellish; to change fancifully; to present under new aspects, as of form, key, measure, etc. See | варьировать; украшать; изменять |
| 98 | several (noun, №9) | A woman's loose outer garment, capable of being worn as a shawl, or in other forms. | накидка; шаль; женская верхняя одежда |
| 99 | brown (verb, №17) | Synonym of poop (“to defecate”). | испражняться; какать |
| 100 | ensure (verb, №2) | To make a pledge to (someone); to promise, guarantee (someone of something); to assure. | заверить; гарантировать; обещать |
