const MESSAGE =
  'Query YouTube through src/youtube/selectors.ts with q(), qAll() or matches().'

const SELECTOR_METHODS = new Set([
  'querySelector',
  'querySelectorAll',
  'closest',
  'matches',
])
const LOOKUP_METHODS = new Set([
  'getElementById',
  'getElementsByClassName',
  'getElementsByTagName',
])

const OWN_PART = /^(\.ytr-|#ytr-|\[data-ytr-|[a-z][a-z0-9]*\.ytr-)/
const LEGACY_OWN_PART =
  /^(\.yt-collections?__|\.yt-watch-comment|\.yt-watch-tabs__|\.yt-results-filters(?![\w-])|\.secondary__tabs(?![\w-]))/
const NATIVE_TAG = /^[a-z][a-z0-9]*$/
const UNRESOLVED = '\0'

function methodName({ callee }) {
  if (callee.type !== 'MemberExpression') return null
  const { property, computed } = callee
  if (!computed) return property.name
  return property.type === 'Literal' ? property.value : null
}

function constantValue(node, scope) {
  if (node.type === 'Identifier') {
    for (let current = scope; current; current = current.upper) {
      const variable = current.set.get(node.name)
      if (!variable) continue
      const definition = variable.defs[0]
      return definition?.parent?.kind === 'const' && definition.node.init
        ? definition.node.init
        : null
    }
    return null
  }
  if (node.type === 'MemberExpression' && !node.computed) {
    let object = constantValue(node.object, scope)
    if (object?.type === 'TSAsExpression') object = object.expression
    return (
      object?.properties?.find(
        (property) => property.key?.name === node.property.name,
      )?.value ?? null
    )
  }
  return node
}

function textOf(node, scope) {
  const value = constantValue(node, scope)
  if (value?.type === 'Literal' && typeof value.value === 'string') {
    return value.value
  }
  if (value?.type !== 'TemplateLiteral') return null

  return value.quasis.reduce((text, quasi, index) => {
    const expression = value.expressions[index]
    const filled = expression
      ? (textOf(expression, scope) ?? UNRESOLVED)
      : ''
    return text + quasi.value.cooked + filled
  }, '')
}

function partsOf(selector) {
  return selector.split(',').map((part) => part.trim())
}

function isAllowed(method, selector) {
  const parts = partsOf(selector)
  if (
    parts.every((part) => OWN_PART.test(part) || LEGACY_OWN_PART.test(part))
  ) {
    return true
  }
  return method === 'matches' && parts.every((part) => NATIVE_TAG.test(part))
}

function isOwnAttributeTemplate(node, scope) {
  if (node.type !== 'TemplateLiteral' || node.expressions.length !== 1) {
    return false
  }
  const [before, after] = node.quasis.map((quasi) => quasi.value.cooked)
  if (before !== '[' || after !== ']') return false
  return textOf(node.expressions[0], scope)?.startsWith('data-ytr-') ?? false
}

export default {
  meta: {
    type: 'problem',
    schema: [],
    messages: { inline: MESSAGE },
  },
  create(context) {
    return {
      CallExpression(node) {
        const method = methodName(node)
        const report = () => context.report({ node, messageId: 'inline' })

        if (LOOKUP_METHODS.has(method)) return report()
        if (!SELECTOR_METHODS.has(method)) return

        const [argument] = node.arguments
        if (!argument) return

        const scope = context.sourceCode.getScope(node)
        if (isOwnAttributeTemplate(argument, scope)) return

        const selector = textOf(argument, scope)
        if (selector === null || !isAllowed(method, selector)) report()
      },
    }
  },
}
