import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores(['.next/**', 'node_modules/**', 'next-env.d.ts']),
  {
    // Todo texto visible vive en messages/es-MX.json.
    files: ['src/**/*.tsx'],
    rules: {
      'react/jsx-no-literals': ['error', { noStrings: false, noAttributeStrings: false, ignoreProps: true }],
    },
  },
  {
    files: ['src/**/*.test.tsx', 'src/app/dev/**'],
    rules: { 'react/jsx-no-literals': 'off' },
  },
]);
