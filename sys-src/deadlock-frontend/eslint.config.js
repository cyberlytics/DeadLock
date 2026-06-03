import pluginVue from 'eslint-plugin-vue'
import tseslint from 'typescript-eslint'

export default [
  // 1. TypeScript rules for .ts files
  ...tseslint.configs.recommended,
  // 2. Vue rules + vue-eslint-parser for .vue files (must come after TS to override parser)
  ...pluginVue.configs['flat/recommended'],
  // 3. Use TypeScript parser for <script> blocks inside .vue files
  {
    files: ['**/*.vue'],
    languageOptions: {
      parserOptions: {
        parser: tseslint.parser,
      },
    },
  },
  {
    ignores: ['dist/', 'coverage/'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' },
      ],
      'vue/multi-word-component-names': 'off',
      // v-html wird ausschließlich mit ?raw-importierten SVG-Icons aus dem
      // eigenen Bundle verwendet — keine User-Eingabe, kein XSS-Risiko.
      'vue/no-v-html': 'off',
    },
  },
]
