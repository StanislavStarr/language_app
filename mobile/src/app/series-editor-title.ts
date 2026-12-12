const NEW_SERIES = 'new';

export function seriesEditorTitle(params: object | undefined): string {
  const entry = Object.entries(params ?? {}).find(([name]) => name === 'seriesId');
  return entry?.[1] === NEW_SERIES ? 'Создать серию' : 'Редактировать серию';
}
