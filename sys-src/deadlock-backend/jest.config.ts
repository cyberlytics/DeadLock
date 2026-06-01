import type { Config } from 'jest'

const config: Config = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  rootDir: '.',
  testMatch: ['<rootDir>/tests/**/*.spec.ts'],
  collectCoverageFrom: ['src/**/*.ts'],
  coverageThreshold: { global: { branches: 50 } },
  transformIgnorePatterns: ['node_modules/(?!(otplib|@otplib)/)'],
  globals: { 'ts-jest': { isolatedModules: true } },
}

export default config
