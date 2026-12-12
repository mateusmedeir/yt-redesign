import { configDefaults, defineConfig } from 'vitest/config'
import { WxtVitest } from 'wxt/testing/vitest-plugin'

export default defineConfig({
  plugins: [WxtVitest()],
  test: {
    pool: 'vmForks',
    slowTestThreshold: 150,
    environment: 'happy-dom',
    // The router matches youtube.com URLs, reached with `history.pushState`.
    environmentOptions: { happyDOM: { url: 'https://www.youtube.com/' } },
    setupFiles: ['tests/setup.ts'],
    include: ['tests/**/*.test.ts'],
    // Needs both builds in .output/; runs through `pnpm test:manifest`.
    exclude: [...configDefaults.exclude, 'tests/manifest/**'],
  },
})
