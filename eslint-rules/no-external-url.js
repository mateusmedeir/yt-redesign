// Part of the network gate (see eslint.config.js). A rule, not selectors: a
// selector cannot follow a value down to where it starts.

// `http://`, `https://` and protocol-relative `//`.
const EXTERNAL = /^\s*(https?:)?\/\//i
// An external `@import` / `url()`, `src` or `<link href>` inside a string.
const EXTERNAL_IN_TEXT =
  /(@import\s+(url\(\s*)?|url\(\s*|(<[a-z][^>]*\ssrc(set)?|<link\b[^>]*\shref)\s*=\s*)["']?\s*(https?:)?\/\//i
const URL_ATTRIBUTES = /^(src|href|srcset|action)$/i

/**
 * Whether the value is, or starts with, an external URL: the leftmost operand
 * of a concatenation, the first part of a template and either result of `?:`,
 * `||`, `&&` and `??`.
 */
function startsExternal(node) {
  switch (node?.type) {
    case 'Literal':
      return typeof node.value === 'string' && EXTERNAL.test(node.value)
    case 'TemplateLiteral': {
      const start = node.quasis[0].value.raw
      return start === ''
        ? startsExternal(node.expressions[0])
        : EXTERNAL.test(start)
    }
    case 'BinaryExpression':
      return node.operator === '+' && startsExternal(node.left)
    case 'LogicalExpression':
      return startsExternal(node.left) || startsExternal(node.right)
    case 'ConditionalExpression':
      return startsExternal(node.consequent) || startsExternal(node.alternate)
    case 'TSAsExpression':
    case 'TSSatisfiesExpression':
    case 'TSNonNullExpression':
    case 'TSTypeAssertion':
    case 'ChainExpression':
      return startsExternal(node.expression)
    default:
      return false
  }
}

const nameOf = (key) => key?.name ?? key?.value

const isUrlAttribute = (name) =>
  typeof name === 'string' && URL_ATTRIBUTES.test(name)

export default {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      import: 'External import. {{reason}}',
      attribute: 'External URL in src, href, srcset or action. {{reason}}',
      setAttribute: 'External URL set with setAttribute. {{reason}}',
      audio: 'External URL loaded by new Audio(). {{reason}}',
      text: 'External asset in CSS or markup text. {{reason}}',
    },
  },
  create(context) {
    const report = (node, messageId) =>
      context.report({
        node,
        messageId,
        data: {
          reason:
            'Only src/remote/ may use the network (the privacy policy promises no request).',
        },
      })

    const check = (value, messageId) => {
      if (startsExternal(value)) report(value, messageId)
    }

    const checkSource = (node) => check(node.source, 'import')

    return {
      ImportExpression: checkSource,
      ImportDeclaration: checkSource,
      ExportNamedDeclaration: checkSource,
      ExportAllDeclaration: checkSource,
      // `el.src = …` and `el['src'] = …`.
      AssignmentExpression(node) {
        if (isUrlAttribute(nameOf(node.left.property))) {
          check(node.right, 'attribute')
        }
      },
      // `{ src: … }`, as passed to `Object.assign` or an element factory.
      Property(node) {
        if (isUrlAttribute(nameOf(node.key))) check(node.value, 'attribute')
      },
      CallExpression(node) {
        const [attribute, value] = node.arguments
        if (
          node.callee.property?.name === 'setAttribute' &&
          isUrlAttribute(attribute?.value)
        ) {
          check(value, 'setAttribute')
        }
      },
      // `new Audio(url)` and `new window.Audio(url)` load the file at once.
      NewExpression(node) {
        const name = node.callee.name ?? node.callee.property?.name
        if (name === 'Audio') check(node.arguments[0], 'audio')
      },
      Literal(node) {
        if (typeof node.value === 'string' && EXTERNAL_IN_TEXT.test(node.value))
          report(node, 'text')
      },
      // The whole template, so a tag opened before a `${}` is still seen after
      // it. The placeholder cannot close a tag or start a URL.
      TemplateLiteral(node) {
        const text = node.quasis.map((quasi) => quasi.value.raw).join('x')
        if (EXTERNAL_IN_TEXT.test(text)) report(node, 'text')
      },
    }
  },
}
