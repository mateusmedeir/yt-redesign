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
  'getElementsByTagNameNS',
  'getElementsByName',
])

const OWN_NAME = /^ytr-/
const OWN_ATTRIBUTE = /^data-ytr-/
const LEGACY_OWN_CLASS =
  /^(yt-collections?__[\w-]+|yt-watch-comment(__[\w-]+)?|yt-watch-tabs__[\w-]+|yt-results-filters|secondary__tabs)$/
const NATIVE_TAG = /^[a-z][a-z0-9]*$/
const UNRESOLVED = '\0'

const SIMPLE_SELECTOR =
  /^(?:(?<tag>\*|[a-z][\w-]*)|#(?<id>[\w-]+)|\.(?<className>[\w-]+)|\[\s*(?<attribute>[\w-]+)\s*(?:[~|^$*]?=\s*(?:"[^"]*"|'[^']*'|[\w-]+)(?:\s+[is])?\s*)?\]|::?(?<pseudo>[\w-]+)(?:\((?<argument>.*)\))?)/i

function methodName({ callee }) {
  if (callee.type !== 'MemberExpression') return null
  const { property, computed } = callee
  if (!computed) return property.name
  if (property.type === 'Literal') return property.value
  return property.type === 'TemplateLiteral' && !property.expressions.length
    ? property.quasis[0].value.cooked
    : null
}

function unwrap(node) {
  return node?.type === 'TSAsExpression' ||
    node?.type === 'TSSatisfiesExpression'
    ? unwrap(node.expression)
    : node
}

function constantValue(node, scope) {
  const expression = unwrap(node)
  if (expression.type === 'Identifier') {
    for (let current = scope; current; current = current.upper) {
      const variable = current.set.get(expression.name)
      if (!variable) continue
      const definition = variable.defs[0]
      return definition?.parent?.kind === 'const' && definition.node.init
        ? unwrap(definition.node.init)
        : null
    }
    return null
  }
  if (expression.type === 'MemberExpression' && !expression.computed) {
    const object = constantValue(expression.object, scope)
    const property = object?.properties?.find(
      (candidate) => candidate.key?.name === expression.property.name,
    )
    return unwrap(property?.value) ?? null
  }
  return expression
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

function splitOutsideGroups(selector, separators) {
  const pieces = [{ text: '', separator: '' }]
  let depth = 0
  let quote = null

  for (const character of selector) {
    const current = pieces.at(-1)
    if (!quote && depth === 0 && separators.includes(character)) {
      if (current.text) pieces.push({ text: '', separator: character })
      else if (character.trim()) current.separator = character
      continue
    }
    if (quote) {
      if (character === quote) quote = null
    } else if (character === '"' || character === "'") quote = character
    else if (character === '(' || character === '[') depth += 1
    else if (character === ')' || character === ']') depth -= 1
    current.text += character
  }

  return pieces
}

function simpleSelectorsOf(compound) {
  const found = []
  let rest = compound
  while (rest) {
    const match = SIMPLE_SELECTOR.exec(rest)
    if (!match) return null
    found.push(match.groups)
    rest = rest.slice(match[0].length)
  }
  return found
}

function isForeign({ tag, id, className, pseudo, argument }) {
  if (tag?.includes('-')) return true
  if (id) return !OWN_NAME.test(id)
  if (className) {
    return !OWN_NAME.test(className) && !LEGACY_OWN_CLASS.test(className)
  }
  if (argument === undefined || pseudo.startsWith('nth-')) return false
  return !isOwnSelectorList(argument)
}

function isOwnMarker({ id, className, attribute }) {
  return Boolean(id || className) || OWN_ATTRIBUTE.test(attribute ?? '')
}

function isOwnComplexSelector(selector) {
  let hasOwnCompound = false
  let hasOwnAncestor = false
  let previousIsOwn = false

  for (const { text, separator } of splitOutsideGroups(selector, ' >+~\n\t')) {
    if (!text) continue
    if (previousIsOwn && !'+~'.includes(separator || ' ')) {
      hasOwnAncestor = true
    }

    const simple = simpleSelectorsOf(text)
    if (!simple || simple.some(isForeign)) return false

    previousIsOwn = simple.some(isOwnMarker)
    hasOwnCompound ||= previousIsOwn
    if (!previousIsOwn && !hasOwnAncestor && text !== ':scope') return false
  }

  return hasOwnCompound
}

function partsOf(selectorList) {
  return splitOutsideGroups(selectorList, ',').map(({ text }) => text.trim())
}

function isOwnSelectorList(selectorList) {
  return partsOf(selectorList).every(isOwnComplexSelector)
}

function isAllowed(method, selector) {
  if (isOwnSelectorList(selector)) return true
  return (
    method === 'matches' &&
    partsOf(selector).every((part) => NATIVE_TAG.test(part))
  )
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
        const selector = textOf(argument, scope)
        if (selector === null || !isAllowed(method, selector)) report()
      },
    }
  },
}
