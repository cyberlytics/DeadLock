import tseslint from 'typescript-eslint'

export default tseslint.config(...tseslint.configs.recommended, {
  ignores: ['dist/', 'coverage/'],
  rules: {
    '@typescript-eslint/no-explicit-any': 'warn',
    // Mirror the frontend config: allow intentional `_`-prefixed throwaways and
    // the rest-sibling omit idiom (e.g. `const { map_id: _, ...rest } = x`).
    '@typescript-eslint/no-unused-vars': ['error', {
      argsIgnorePattern: '^_',
      varsIgnorePattern: '^_',
      ignoreRestSiblings: true,
    }],
  },
})
