import fsd from '@feature-sliced/steiger-plugin';
import { defineConfig } from 'steiger';

export default defineConfig([
  ...fsd.configs.recommended,
  {
    files: [
      './src/entities/book/**',
      './src/entities/bookmark/**',
      './src/features/ask-book/**',
      './src/features/manage-series/**',
      './src/features/upload-book/**',
      './src/features/delete-book/**',
      './src/features/delete-account/**',
      './src/features/reader-settings/**',
      './src/features/save-reading-progress/**',
      './src/widgets/reader-view/**',
      './src/widgets/study-answer/**',
      './src/widgets/study-assemble/**',
      './src/widgets/study-introduction/**',
      './src/widgets/study-matching/**',
      './src/widgets/study-vanish/**',
      './src/widgets/study-verbs/**',
      './src/widgets/word-lookup-sheet/**',
    ],
    rules: { 'fsd/insignificant-slice': 'off' },
  },
]);
