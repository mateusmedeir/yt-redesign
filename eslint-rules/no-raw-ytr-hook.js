import {
  findVariable,
  nameOf,
  staticPropertyName as staticName,
  unwrapTS,
} from './ast.js'

const HOOK_PREFIX = 'data-ytr-'
const NAME_ARGUMENT_INDEX = {
  setAttribute: 0,
  removeAttribute: 0,
  toggleAttribute: 0,
  setAttributeNS: 1,
  removeAttributeNS: 1,
}
const DATASET_HOOK = /^ytr([A-Z]|$)/

export default {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      attribute:
        'Do not set, toggle or remove a data-ytr-* attribute directly. Use setHook() or removeHook() from src/utils/hooks.ts, or setScopedAttribute() from src/utils/scope.ts.',
      dataset:
        'Do not read or write a data-ytr-* hook through dataset. Use setHook(), removeHook() or queryHook() from src/utils/hooks.ts.',
    },
  },
  create(context) {
    const isHookName = (value) =>
      typeof value === 'string' && value.startsWith(HOOK_PREFIX)

    const resolvesToHook = (expression, seen = new Set()) => {
      const node = unwrapTS(expression)
      if (!node || seen.has(node)) return false
      seen.add(node)

      switch (node.type) {
        case 'Literal':
          return isHookName(node.value)
        case 'TemplateLiteral':
          return isHookName(node.quasis[0].value.cooked)
        case 'Identifier': {
          const variable = findVariable(
            context.sourceCode.getScope(node),
            node.name,
          )
          const [definition] = variable?.defs ?? []
          return (
            definition?.type === 'Variable' &&
            definition.parent.kind === 'const' &&
            resolvesToHook(definition.node.init, seen)
          )
        }
        case 'MemberExpression': {
          const object = unwrapTS(node.object)
          const key = staticName(node)
          if (object?.type !== 'Identifier' || key === null) return false
          const variable = findVariable(
            context.sourceCode.getScope(object),
            object.name,
          )
          const [definition] = variable?.defs ?? []
          const initializer = unwrapTS(definition?.node?.init)
          return (
            definition?.type === 'Variable' &&
            definition.parent.kind === 'const' &&
            initializer?.type === 'ObjectExpression' &&
            initializer.properties.some(
              (property) =>
                property.type === 'Property' &&
                !property.computed &&
                nameOf(property.key) === key &&
                resolvesToHook(property.value, seen),
            )
          )
        }
        default:
          return false
      }
    }

    return {
      CallExpression(node) {
        const { callee } = node
        if (callee.type !== 'MemberExpression') return
        const method = staticName(callee)
        if (!Object.hasOwn(NAME_ARGUMENT_INDEX, method)) return
        if (resolvesToHook(node.arguments[NAME_ARGUMENT_INDEX[method]])) {
          context.report({ node, messageId: 'attribute' })
        }
      },
      MemberExpression(node) {
        const object = unwrapTS(node.object)
        if (
          object?.type !== 'MemberExpression' ||
          staticName(object) !== 'dataset'
        ) {
          return
        }
        const key = staticName(node)
        if (typeof key === 'string' && DATASET_HOOK.test(key)) {
          context.report({ node, messageId: 'dataset' })
        }
      },
    }
  },
}
