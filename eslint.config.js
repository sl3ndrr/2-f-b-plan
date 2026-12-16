import eslint from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig(
  globalIgnores([
    'dist/**',
    'dist-single/**',
    'coverage/**',
    'docs/legacy/**',
    'docs/screenshots/**',
  ]),
  eslint.configs.recommended,
  tseslint.configs.recommended,
);
