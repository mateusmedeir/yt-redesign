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
  /^(?:(?<tag>\*|[a-z][\w-]*)|#(?<id>[\w-]+)|\.(?<className>[\w-]+)|\[\s*(?<attribute>[\w-]+)\s*(?:[~|^$*]?=\s*(?<value>"[^"]*"|'[^']*'|[\w-]+)(?:\s+[is])?\s*)?\]|::?(?<pseudo>[\w-]+))/i
const NTH_ARGUMENT =
  /^\s*(?:odd|even|[+-]?\d*n(?:\s*[+-]\s*\d+)?|[+-]?\d+)\s*(?:\s+of\s+(?<of>.+))?$/i
const IDENTITY_ATTRIBUTE = /^(id|class|is)$/i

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

function closingParenthesis(text, open) {
  let depth = 0
  let quote = null
  for (let index = open; index < text.length; index += 1) {
    const character = text[index]
    if (quote) {
      if (character === quote) quote = null
    } else if (character === '"' || character === "'") quote = character
    else if (character === '(') depth += 1
    else if (character === ')') {
      depth -= 1
      if (depth === 0) return index
    }
  }
  return -1
}

function simpleSelectorsOf(compound) {
  const found = []
  let rest = compound
  while (rest) {
    const match = SIMPLE_SELECTOR.exec(rest)
    if (!match) return null
    const simple = { ...match.groups }
    let length = match[0].length
    if (simple.pseudo && rest[length] === '(') {
      const close = closingParenthesis(rest, length)
      if (close === -1) return null
      simple.argument = rest.slice(length + 1, close)
      length = close + 1
    }
    found.push(simple)
    rest = rest.slice(length)
  }
  return found
}

function isOwnValue({ attribute, value }) {
  const tokens = value.replace(/^(["'])(.*)\1$/, '$2').split(/\s+/)
  return tokens.every(
    (token) =>
      OWN_NAME.test(token) ||
      (/^class$/i.test(attribute) && LEGACY_OWN_CLASS.test(token)),
  )
}

function isForeignNth(argument) {
  const match = NTH_ARGUMENT.exec(argument)
  return !match || (match.groups.of !== undefined && !isOwnSelectorList(match.groups.of))
}

function isForeign({ tag, id, className, attribute, value, pseudo, argument }) {
  if (tag?.includes('-')) return true
  if (id) return !OWN_NAME.test(id)
  if (className) {
    return !OWN_NAME.test(className) && !LEGACY_OWN_CLASS.test(className)
  }
  if (attribute) {
    return (
      IDENTITY_ATTRIBUTE.test(attribute) &&
      (value === undefined || !isOwnValue({ attribute, value }))
    )
  }
  if (argument === undefined) return false
  if (pseudo.startsWith('nth-')) return isForeignNth(argument)
  return !isOwnSelectorList(argument)
}

function hasForeignAttribute(simple) {
  return simple.some(
    ({ attribute }) => attribute && !OWN_ATTRIBUTE.test(attribute),
  )
}

function hasNativeTag(simple) {
  return simple.some(({ tag }) => tag && tag !== '*' && !tag.includes('-'))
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
    if (hasForeignAttribute(simple) && !previousIsOwn && !hasNativeTag(simple)) {
      return false
    }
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
