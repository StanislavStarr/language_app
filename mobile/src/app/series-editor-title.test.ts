import { seriesEditorTitle } from './series-editor-title';

describe('seriesEditorTitle', () => {
  it('names the screen after what it does', () => {
    expect(seriesEditorTitle({ seriesId: 'new' })).toBe('Создать серию');
    expect(seriesEditorTitle({ seriesId: 's1' })).toBe('Редактировать серию');
    expect(seriesEditorTitle(undefined)).toBe('Редактировать серию');
  });
});
