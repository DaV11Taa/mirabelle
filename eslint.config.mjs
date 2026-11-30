import { defineConfig, globalIgnores } from 'eslint/config'
import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTs from 'eslint-config-next/typescript'

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  // App Router only: this Pages Router rule has nothing to check here.
  { rules: { '@next/next/no-html-link-for-pages': 'off' } },
  // Plain Node scripts (CommonJS) load modules with require().
  { files: ['**/*.cjs'], rules: { '@typescript-eslint/no-require-imports': 'off' } },
  globalIgnores([
    '.next/**',
    'out/**',
    'build/**',
    'next-env.d.ts',
    'legacy/**',
    'playwright-report/**',
    'test-results/**',
  ]),
])
