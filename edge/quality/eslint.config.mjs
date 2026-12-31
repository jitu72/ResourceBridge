import js from '@eslint/js';

// Worker sources are ES modules on the Web-standard runtime; the embedded
// browser script (scripts/lint.mjs lints APP_JS from src/pages.js as the
// virtual browser-app.js) is a classic script on browser globals.
const correctnessRules = {
  // @eslint/js recommended set is applied via js.configs.recommended below;
  // these add checks the recommended set does not cover, without style rules.
  eqeqeq: ['error', 'always', { null: 'ignore' }],
  'no-eval': 'error',
  'no-implied-eval': 'error',
  'no-new-func': 'error',
  'radix': 'error',
  'use-isnan': 'error',
  'valid-typeof': 'error',
};

const workerGlobals = {
  crypto: 'readonly',
  Response: 'readonly',
  TextEncoder: 'readonly',
  URL: 'readonly',
  URLSearchParams: 'readonly',
};

const browserGlobals = {
  document: 'readonly',
  window: 'readonly',
  location: 'readonly',
  localStorage: 'readonly',
  URLSearchParams: 'readonly',
  fetch: 'readonly',
  navigator: 'readonly',
};

const nodeGlobals = {
  process: 'readonly',
  console: 'readonly',
};

export default [
  {
    ignores: ['node_modules/**', 'dist/**', '.wrangler/**'],
  },
  js.configs.recommended,
  {
    files: ['**/*.js'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: workerGlobals,
    },
    rules: correctnessRules,
  },
  {
    files: ['**/browser-app.js'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'script',
      globals: browserGlobals,
    },
    rules: correctnessRules,
  },
  {
    files: ['**/*.mjs'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: nodeGlobals,
    },
    rules: correctnessRules,
  },
];
