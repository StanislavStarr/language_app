# Токены

Код: `mobile/src/shared/ui/theme` (`colors.ts`, `radii.ts`, `spacing.ts`, `typography.ts`), доступ через `useTheme()`.
Проверка значений: `tokens.test.ts`.

## Цвета (светлая схема, всё приложение)

| Токен Figma | Ключ в коде | Значение |
| --- | --- | --- |
| `color-canvas` | `background` | `#F8F7FB` |
| `color-surface` | `surface` | `#FFFFFF` |
| `color-border` | `border` | `#E4DFEB` |
| `color-ink` | `text` | `#292332` |
| `color-muted` | `textMuted` | `#746C7F` |
| `color-primary` | `primary` | `#7552C8` |
| (текст на primary) | `onPrimary` | `#FFFFFF` |
| `color-primarySoft` | `primarySoft` | `#EEE7FA` |
| `color-peach` | `peach` | `#FBE8DB` |
| `color-green` / `color-greenSoft` | `green` / `greenSoft` | `#23684F` / `#E6F2EB` |
| `color-danger` | `danger` | `#B03047` |
| `color-disabled` | `disabled` | `#D8D1E2` |
| бумага читалки | `reader` | `#FFFCF7` |
| `color-dark` / `color-darkText` | `dark` / `darkText` | `#25212C` / `#F2EDF8` (Toast) |
| затемнение | `overlay` | `rgba(0, 0, 0, 0.5)` |

Ключи `dark` и `darkText` (Toast) одинаковы в обеих схемах, `reader` в тёмной схеме равен фону. Тёмная схема существует только внутри читалки (`SchemeOverrideProvider value="dark"`). Приложение всегда светлое и не
следует за темой телефона. Значения тёмной палитры предварительные (старые + выведенные), сверяются с экраном 65 в T7.14.

## Радиусы

Figma: 12, 16, 24, 32. В коде: `md` 12 (старый), `r16`, `r24`, `r32`; старые `sm` 6 и `lg` 20 остаются, пока их используют
экраны; уходят в задачах переверстки.

## Отступы

Figma: 4, 8, 12, 16, 20. В коде: `xs` 4, `sm` 8, `s12`, `md` 16, `s20`; старые `lg` 24 и `xl` 32 остаются до переверстки
экранов (решение владельца: экраны не меняем до своей задачи).

## Текст

Шрифты: Manrope (интерфейс), Literata (читалка), загружаются `FontGate` (`src/app/font-gate.tsx`) до показа экранов; при
ошибке загрузки приложение показывается системным шрифтом. Веса задаются именем семейства (`FONT_FAMILY`), а не `fontWeight`.

| Вариант | Шрифт | Размер / высота строки |
| --- | --- | --- |
| `heading` | Manrope ExtraBold | 23 / 30 |
| `title` | Manrope Bold | 18 / 25 |
| `body` | Manrope Regular | 16 / 24 |
| `button` | Manrope Bold | 15 / 22 |
| `label` | Manrope SemiBold | 13 / 19 |
| `caption` | Manrope Medium | 12 / 18 |
| `reader` | Literata Regular | 19 / 32 |

`AppText` принимает любой вариант; `heading` и `title` получают роль `header`.
