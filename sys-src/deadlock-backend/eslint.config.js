import tseslint from 'typescript-eslint'

export default tseslint.config(...tseslint.configs.recommended, {
  ignores: ['dist/', 'coverage/'],
  rules: {
    '@typescript-eslint/no-explicit-any': 'warn',
  },
})
