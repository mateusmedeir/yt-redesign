import { defineConfig } from 'wxt'

const YOUTUBE_MATCHES = ['https://www.youtube.com/*']

// The only source of the manifest for both browsers.
export default defineConfig({
  srcDir: 'src',
  publicDir: 'public',
  manifestVersion: 3,
  // No ambient globals: a missing import has to fail the type check.
  imports: false,
  vite: () => ({
    build: {
      // Minifiers merge rules and drop fallback declarations. The stylesheets
      // are shipped as written so the cascade behaves as it did before.
      cssMinify: false,
    },
  }),
  manifest: ({ browser }) => ({
    name: 'Youtube Redesign',
    description: 'Extension based on the Juxtopposed Youtube UI redesign',
    // `storage`: local UI preferences. No install warning, nothing leaves the device.
    permissions: ['storage'],
    web_accessible_resources: [
      {
        resources: ['assets/*.svg'],
        matches: YOUTUBE_MATCHES,
      },
    ],
    ...(browser === 'firefox' && {
      browser_specific_settings: {
        gecko: {
          id: 'extension_id@youtuberedesign.com',
          strict_min_version: '140.0',
          data_collection_permissions: { required: ['none'] },
        },
      },
    }),
  }),
})
