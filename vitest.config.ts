import { configDefaults, defineConfig } from 'vitest/config'
import { WxtVitest } from 'wxt/testing/vitest-plugin'

export default defineConfig({
  plugins: [WxtVitest()],
  test: {
    environment: 'happy-dom',
    include: ['tests/**/*.test.ts'],
    // Needs both builds in .output/; runs through `pnpm test:manifest`.
    exclude: [...configDefaults.exclude, 'tests/manifest/**'],
  },
})
