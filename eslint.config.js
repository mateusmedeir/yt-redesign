import js from '@eslint/js'
import { defineConfig, globalIgnores } from 'eslint/config'
import tseslint from 'typescript-eslint'

import noExternalUrl from './eslint-rules/no-external-url.js'

// Network gate: the extension makes no request unless the user turns it on, and
// only src/remote/ may use the network. It reads the syntax tree, so a URL that
// is only known at run time is not seen. tests/gates/ runs these rules on
// snippets, and scans the CSS and HTML that ESLint cannot read.
//
// One allowed external URL: CHANGELOG_URL in src/entrypoints/background.ts.
// Opening a tab the user sees is not a hidden request, so `tabs.create` is not
// restricted; every rule below still applies to that file.
const NETWORK_MESSAGE =
  'Only src/remote/ may use the network (the privacy policy promises no request).'

const NETWORK_GLOBALS = [
  'fetch',
  'XMLHttpRequest',
  'WebSocket',
  'EventSource',
  // A worker loads its script from a URL.
  'Worker',
  'SharedWorker',
]

const restrictSyntax = (selectors, message) => ({
  selector: selectors.join(', '),
  message: `${message} ${NETWORK_MESSAGE}`,
})

const networkRules = {
  // External URLs in imports, URL attributes, CSS and markup text.
  'network/no-external-url': 'error',
  'no-restricted-globals': [
    'error',
    {
      globals: NETWORK_GLOBALS.map((name) => ({
        name,
        message: NETWORK_MESSAGE,
      })),
      // Also `window.fetch`, `globalThis.WebSocket` and `self.EventSource`.
      checkGlobalObject: true,
    },
  ],
  'no-restricted-properties': [
    'error',
    // On any object: `navigator`, `window.navigator` or an alias.
    { property: 'sendBeacon', message: NETWORK_MESSAGE },
  ],
  'no-restricted-syntax': [
    'error',
    restrictSyntax(
      [
        // `const { fetch } = window`, which `checkGlobalObject` does not see.
        `VariableDeclarator[init.name=/^(window|globalThis|self)$/] > ObjectPattern > Property[key.name=/^(${NETWORK_GLOBALS.join('|')})$/]`,
      ],
      'Network API taken from the global object.',
    ),
  ],
}

export default defineConfig(
  globalIgnores(['.output/', '.wxt/', 'coverage/']),
  {
    files: ['src/**/*.{ts,mts,cts}', 'tests/**/*.ts'],
    extends: [js.configs.recommended, tseslint.configs.recommended],
  },
  {
    files: ['src/**/*.{ts,mts,cts,js,mjs,cjs}'],
    // The override: the remote module is the one allowed to use the network.
    ignores: ['src/remote/**'],
    languageOptions: {
      // `checkGlobalObject` only follows global objects that are declared.
      globals: { globalThis: 'readonly', self: 'readonly', window: 'readonly' },
    },
    plugins: { network: { rules: { 'no-external-url': noExternalUrl } } },
    rules: networkRules,
  },
)
