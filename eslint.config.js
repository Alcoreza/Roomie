// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettierConfig = require('eslint-config-prettier');

// Architecture boundary (FRONTEND_ARCHITECTURE.md §3 and §17): UI code may only reach data through
// the repository instances exported by src/data/index.ts.
const uiBoundary = {
  patterns: [
    {
      group: ['@/data/mock', '@/data/mock/*', '**/data/mock/**'],
      message: 'Screens and features must use repositories from "@/data", never mock fixtures.',
    },
  ],
  paths: [
    {
      name: '@react-native-async-storage/async-storage',
      message: 'Storage belongs behind a repository in src/data, not in UI code.',
    },
  ],
};

module.exports = defineConfig([
  expoConfig,
  prettierConfig,
  {
    // supabase/functions is Deno code, deployed with the Supabase CLI.
    ignores: ['dist/*', 'node_modules/*', '.expo/*', 'docs/*', 'supabase/functions/*'],
  },
  {
    files: ['src/app/**', 'src/features/**', 'src/components/**', 'src/hooks/**'],
    // Tests may use seed IDs to set up scenarios.
    ignores: ['**/__tests__/**'],
    rules: {
      'no-restricted-imports': ['error', uiBoundary],
    },
  },
]);
