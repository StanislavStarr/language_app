import fsd from '@feature-sliced/steiger-plugin';
import { defineConfig } from 'steiger';

export default defineConfig([
  ...fsd.configs.recommended,
  {
    files: [
      './src/entities/lexeme/**',
      './src/entities/vocabulary-item/**',
      './src/entities/collection/**',
    ],
    rules: { 'fsd/insignificant-slice': 'off' },
  },
]);
