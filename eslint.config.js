import js from '@eslint/js'
import { defineConfig, globalIgnores } from 'eslint/config'
import tseslint from 'typescript-eslint'

import noExternalUrl from './eslint-rules/no-external-url.js'
import noRawDomQuery from './eslint-rules/no-raw-dom-query.js'
import noRawMutationObserver from './eslint-rules/no-raw-mutation-observer.js'
import noRawYtrHook from './eslint-rules/no-raw-ytr-hook.js'

const ytr = {
  rules: {
    'no-raw-dom-query': noRawDomQuery,
    'no-raw-mutation-observer': noRawMutationObserver,
    'no-raw-ytr-hook': noRawYtrHook,
  },
}

const SOURCE_FILES = 'src/**/*.{ts,mts,cts,js,mjs,cjs}'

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
  'importScripts',
  'WebTransport',
  'fetchLater',
  // Contacts STUN and TURN servers, and peers.
  'RTCPeerConnection',
]

const GLOBAL_OBJECT = '/^(window|globalThis|self)$/'
const NETWORK_PROPERTY = `ObjectPattern > Property[key.name=/^(${NETWORK_GLOBALS.join('|')})$/]`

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
        // `const { fetch } = window` and `({ fetch: f } = window)`, which
        // `checkGlobalObject` does not see.
        `VariableDeclarator[init.name=${GLOBAL_OBJECT}] > ${NETWORK_PROPERTY}`,
        `AssignmentExpression[right.name=${GLOBAL_OBJECT}] > ${NETWORK_PROPERTY}`,
      ],
      'Network API taken from the global object.',
    ),
    restrictSyntax(
      [
        // `navigator.serviceWorker.register`, also from a destructured
        // `serviceWorker` and with `['register']`.
        'MemberExpression:matches([property.name="register"], [property.value="register"]):matches([object.name="serviceWorker"], [object.property.name="serviceWorker"], [object.property.value="serviceWorker"])',
      ],
      'Service worker registration.',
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
    // A comment cannot switch the gate off.
    linterOptions: { noInlineConfig: true },
    plugins: { network: { rules: { 'no-external-url': noExternalUrl } } },
    rules: networkRules,
  },
  {
    files: [
      'src/features/**/*.{ts,mts,cts,js,mjs,cjs}',
      'src/entrypoints/**/*.{ts,mts,cts,js,mjs,cjs}',
    ],
    plugins: { ytr },
    rules: { 'ytr/no-raw-dom-query': 'error' },
  },
  {
    files: [SOURCE_FILES],
    ignores: ['src/utils/observe.ts'],
    linterOptions: { noInlineConfig: true },
    plugins: { ytr },
    rules: {
      'ytr/no-raw-mutation-observer': [
        'error',
        {
          helper: 'observe',
          allow: {
            'src/entrypoints/youtube.content/router.ts': {
              count: 1,
              reason:
                'legacy router with its own stop() lifecycle, replaced in Phase 3',
            },
            'src/features/header/index.ts': {
              count: 1,
              reason:
                'keepInSync: one observer attached incrementally to several masthead anchors',
            },
            'src/features/watch-menu/index.ts': {
              count: 1,
              reason:
                'countLabelObserver: re-targeted with disconnect() and observe() when YouTube swaps #view-count',
            },
            'src/features/sidebar/native-popup.ts': {
              count: 2,
              reason:
                'per-dropdown observer pair held in a Map and disconnected one by one',
            },
          },
        },
      ],
    },
  },
  {
    files: [SOURCE_FILES],
    ignores: ['src/utils/hooks.ts', 'src/utils/scope.ts'],
    linterOptions: { noInlineConfig: true },
    plugins: { ytr },
    rules: { 'ytr/no-raw-ytr-hook': 'error' },
  },
  {
    files: ['tests/**/*.ts'],
    ignores: ['tests/wait.ts'],
    linterOptions: { noInlineConfig: true },
    plugins: { ytr },
    rules: {
      'ytr/no-raw-mutation-observer': [
        'error',
        {
          helper: 'wait',
          allow: {
            'tests/unit/observe.test.ts': {
              count: 3,
              reason:
                'passes a real MutationObserver to observeAncestors and hasAddedNodes',
            },
            'tests/unit/dom.test.ts': {
              count: 1,
              reason:
                'uses takeRecords() synchronously, which async tests/wait.ts cannot express',
            },
          },
        },
      ],
    },
  },
)
