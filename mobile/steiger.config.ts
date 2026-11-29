import fsd from '@feature-sliced/steiger-plugin';
import { defineConfig } from 'steiger';

export default defineConfig([
  ...fsd.configs.recommended,
  {
    files: [
      './src/entities/book/**',
      './src/features/upload-book/**',
      './src/features/delete-book/**',
      './src/features/reader-settings/**',
      './src/features/save-reading-progress/**',
      './src/widgets/reader-view/**',
    ],
    rules: { 'fsd/insignificant-slice': 'off' },
  },
]);
