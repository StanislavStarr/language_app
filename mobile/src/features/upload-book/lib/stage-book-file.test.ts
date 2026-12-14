import { File } from 'expo-file-system';

import { stageBookFile } from './stage-book-file';

describe('stageBookFile', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('leaves a file that already has a real path as it is', async () => {
    const file = { uri: 'file:///cache/emma.epub', name: 'emma.epub', size: 10 };
    const write = jest.spyOn(File.prototype, 'write');

    await expect(stageBookFile(file)).resolves.toBe(file);
    expect(write).not.toHaveBeenCalled();
  });

  it('copies a content:// document into the cache under its real name', async () => {
    const write = jest.spyOn(File.prototype, 'write');

    const staged = await stageBookFile({
      uri: 'content://media/document%3A1000129845',
      name: 'Amazing_Medical_People-FH_Cornish.epub',
      size: 38690,
    });

    expect(staged).toEqual({
      uri: 'file:///cache/Amazing_Medical_People-FH_Cornish.epub',
      name: 'Amazing_Medical_People-FH_Cornish.epub',
      size: 38690,
    });
    expect(write).toHaveBeenCalledWith(Uint8Array.of(80, 75));
  });

  it('replaces characters that cannot be in a file name', async () => {
    const staged = await stageBookFile({
      uri: 'content://media/document%3A1',
      name: 'a/b:c.epub',
      size: 1,
    });

    expect(staged.uri).toBe('file:///cache/a_b_c.epub');
    expect(staged.name).toBe('a/b:c.epub');
  });
});
