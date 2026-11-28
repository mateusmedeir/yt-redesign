import js from '@eslint/js'
import { defineConfig, globalIgnores } from 'eslint/config'
import tseslint from 'typescript-eslint'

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

// `http://`, `https://` and protocol-relative `//`. esquery ends a regex at the
// first `/`, so slashes are written as \x2F.
const EXTERNAL = String.raw`/^\s*(https?:)?\x2F\x2F/i`
const URL_ATTRIBUTES = '/^(src|href|srcset|action)$/i'
// An external `@import` / `url()`, `src` or `<link href>` inside a string.
const EXTERNAL_IN_TEXT = String.raw`/(@import\s+(url\(\s*)?|url\(\s*|(<[a-z][^>]*\ssrc(set)?|<link\b[^>]*\shref)\s*=\s*)["']?\s*(https?:)?\x2F\x2F/i`

// An external URL that is the value at `at`, or the start of it: the left side
// of a concatenation and either result of `?:`, `||` and `??`.
const externalValue = (at) =>
  [
    at,
    `${at}[type=/^(BinaryExpression|LogicalExpression)$/] > .left`,
    `${at}[type='LogicalExpression'] > .right`,
    `${at}[type='ConditionalExpression'] > .consequent`,
    `${at}[type='ConditionalExpression'] > .alternate`,
  ].flatMap((value) => [
    `${value}[type='Literal'][value=${EXTERNAL}]`,
    `${value}[type='TemplateLiteral'] > TemplateElement:first-child[value.raw=${EXTERNAL}]`,
  ])

const restrictSyntax = (selectors, message) => ({
  selector: selectors.join(', '),
  message: `${message} ${NETWORK_MESSAGE}`,
})

const networkRules = {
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
    restrictSyntax(
      [
        ...externalValue('ImportExpression > .source'),
        ...externalValue('ImportDeclaration > .source'),
        ...externalValue('ExportNamedDeclaration > .source'),
        ...externalValue('ExportAllDeclaration > .source'),
      ],
      'External import.',
    ),
    restrictSyntax(
      [
        // `el.src = …` and `el['src'] = …`.
        ...externalValue(
          `AssignmentExpression[left.property.name=${URL_ATTRIBUTES}] > .right`,
        ),
        ...externalValue(
          `AssignmentExpression[left.property.value=${URL_ATTRIBUTES}] > .right`,
        ),
        // `{ src: … }`, as passed to `Object.assign` or an element factory.
        ...externalValue(`Property[key.name=${URL_ATTRIBUTES}] > .value`),
        ...externalValue(`Property[key.value=${URL_ATTRIBUTES}] > .value`),
      ],
      'External URL in src, href, srcset or action.',
    ),
    restrictSyntax(
      externalValue(
        `CallExpression[callee.property.name='setAttribute'][arguments.0.value=${URL_ATTRIBUTES}] > .arguments:nth-child(2)`,
      ),
      'External URL set with setAttribute.',
    ),
    restrictSyntax(
      [
        `Literal[value=${EXTERNAL_IN_TEXT}]`,
        `TemplateElement[value.raw=${EXTERNAL_IN_TEXT}]`,
      ],
      'External asset in CSS or markup text.',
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
    rules: networkRules,
  },
)
