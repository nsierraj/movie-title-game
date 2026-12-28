import { defineConfig } from 'vite'
import preact from '@preact/preset-vite'

export default defineConfig({
  base: '/movie-title-game/',
  plugins: [preact()],
})
