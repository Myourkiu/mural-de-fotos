import { defineConfig } from 'vite'

export default defineConfig({
  build: {
    ssr: true,
    rolldownOptions: { input: { main: 'src/main.ts' } },
    target: 'node24',
  },
})
