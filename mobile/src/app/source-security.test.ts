/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const SOURCE_ROOT = join(__dirname, '..');
const APP_ROOT = join(__dirname, '../../app');

function productionFiles(root: string): string[] {
  return readdirSync(root, { recursive: true, encoding: 'utf8' })
    .filter((name) => /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name))
    .map((name) => join(root, name));
}

const files = [...productionFiles(SOURCE_ROOT), ...productionFiles(APP_ROOT)].map((path) => ({
  name: relative(join(__dirname, '../..'), path),
  text: readFileSync(path, 'utf8'),
}));

function namesContaining(pattern: RegExp): string[] {
  return files.filter((file) => pattern.test(file.text)).map((file) => file.name);
}

describe('production sources', () => {
  it('print to the console only from the two reviewed development-only helpers', () => {
    const printing = files.filter((file) => file.text.includes('console.'));

    expect(printing.map((file) => file.name).sort()).toEqual([
      'src/shared/api/network-fetch.ts',
      'src/shared/api/report-unexpected-error.ts',
    ]);
    expect(printing.every((file) => file.text.includes('__DEV__'))).toBe(true);
  });

  it('keep credentials in secure storage only', () => {
    expect(namesContaining(/expo-secure-store/)).toEqual([
      'src/entities/session/api/session-storage.ts',
    ]);
  });

  it('keep plain storage for reader settings only', () => {
    expect(namesContaining(/async-storage/)).toEqual([
      'src/features/reader-settings/model/reader-settings-store.ts',
    ]);
  });
});
