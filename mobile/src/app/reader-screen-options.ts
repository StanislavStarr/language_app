import { parsePeekPosition } from '@/pages/reader';

const READER_TITLE = 'Чтение';
const PEEK_TITLE = 'Фрагмент книги';

function stringParam(params: object | undefined, key: string): string | undefined {
  const entry = Object.entries(params ?? {}).find(([name]) => name === key);
  return typeof entry?.[1] === 'string' ? entry[1] : undefined;
}

export function readerScreenOptions(params: object | undefined) {
  const isPeek = parsePeekPosition(stringParam(params, 'position')) !== undefined;
  return {
    headerShown: true,
    title: isPeek ? PEEK_TITLE : READER_TITLE,
    headerBackTitle: 'Библиотека',
  } as const;
}
