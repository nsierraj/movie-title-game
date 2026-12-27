/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import preact from '@preact/preset-vite'

export default defineConfig({
  base: '/movie-title-game/',
  plugins: [preact()],
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
  },
})
