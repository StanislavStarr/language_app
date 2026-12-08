const preset = require('jest-expo/jest-preset');

const FLASH_LIST = '@shopify/flash-list';
const PRESET_PATTERN_END = 'standard-navigation))';

const transformIgnorePatterns = preset.transformIgnorePatterns.map((pattern) =>
  pattern.replace(PRESET_PATTERN_END, `standard-navigation|${FLASH_LIST}))`),
);

if (!transformIgnorePatterns.some((pattern) => pattern.includes(FLASH_LIST))) {
  throw new Error('jest-expo changed its transformIgnorePatterns: update jest.config.js');
}

module.exports = {
  preset: 'jest-expo',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts', '<rootDir>/jest.reset-stores.ts'],
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' },
  transformIgnorePatterns,
};
