// Part of the network gate (see eslint.config.js). A rule, not selectors: a
// selector cannot follow a value down to where it starts.

// `http://`, `https://` and protocol-relative `//`.
const EXTERNAL = /^\s*(https?:)?\/\//i
// An external `@import` / `url()`, `src` or `<link href>` inside a string.
const EXTERNAL_IN_TEXT =
  /(@import\s+(url\(\s*)?|url\(\s*|(<[a-z][^>]*\ssrc(set)?|<link\b[^>]*\shref)\s*=\s*)["']?\s*(https?:)?\/\//i
const URL_ATTRIBUTES = /^(src|href|srcset|action)$/i
// The elements whose `href` is loaded without a click. Any other `href` is a
// link the user sees and follows, like a tab opened with `window.open`.
const HREF_LOADERS = /^(link|image|use)$/i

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

/** The value under any TypeScript wrapper: `as`, `satisfies`, `!`, `<T>`. */
const unwrapTS = (node) =>
  node?.type.startsWith('TS') ? unwrapTS(node.expression) : node

/** `createElement('link')` and `createElementNS(namespace, 'use')`. */
function createsHrefLoader(node) {
  const method = node.callee?.property?.name
  const tag =
    method === 'createElement'
      ? node.arguments[0]
      : method === 'createElementNS'
        ? node.arguments[1]
        : undefined

  return typeof tag?.value === 'string' && HREF_LOADERS.test(tag.value)
}

function findVariable(scope, name) {
  for (let current = scope; current; current = current.upper) {
    const variable = current.set.get(name)
    if (variable) return variable
  }
  return undefined
}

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

    // Only known when this file creates the element: the type of any other
    // value is not in the syntax tree.
    const isHrefLoader = (node) => {
      const element = unwrapTS(node)
      if (element?.type === 'CallExpression') return createsHrefLoader(element)
      if (element?.type !== 'Identifier') return false

      const variable = findVariable(
        context.sourceCode.getScope(element),
        element.name,
      )
      // Its initializer and every later assignment.
      return !!variable?.references.some(({ writeExpr }) => {
        const value = unwrapTS(writeExpr)
        return value?.type === 'CallExpression' && createsHrefLoader(value)
      })
    }

    /** Whether `name`, set on the element `target`, makes a request. */
    const loads = (name, target) =>
      typeof name === 'string' &&
      URL_ATTRIBUTES.test(name) &&
      (name.toLowerCase() !== 'href' || isHrefLoader(target))

    /** The element that receives `{ … }` in `Object.assign(element, { … })`. */
    const assignTarget = ({ parent: object }) => {
      const call = object.parent
      return call?.type === 'CallExpression' &&
        call.callee.object?.name === 'Object' &&
        call.callee.property.name === 'assign'
        ? call.arguments[0]
        : undefined
    }

    const checkSource = (node) => check(node.source, 'import')

    return {
      ImportExpression: checkSource,
      ImportDeclaration: checkSource,
      ExportNamedDeclaration: checkSource,
      ExportAllDeclaration: checkSource,
      // `el.src = …` and `el['src'] = …`.
      AssignmentExpression(node) {
        if (loads(nameOf(node.left.property), node.left.object)) {
          check(node.right, 'attribute')
        }
      },
      // `{ src: … }`, as passed to `Object.assign` or an element factory.
      Property(node) {
        if (loads(nameOf(node.key), assignTarget(node))) {
          check(node.value, 'attribute')
        }
      },
      CallExpression(node) {
        const [attribute, value] = node.arguments
        if (
          node.callee.property?.name === 'setAttribute' &&
          loads(attribute?.value, node.callee.object)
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
