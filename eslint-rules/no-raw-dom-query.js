const MESSAGE =
  'Do not call raw DOM query methods here. Use q()/qAll()/matches() for YouTube, queryOwn()/findClosestOwn() for own nodes, or queryHook()/findClosestHook() for data-ytr-* hooks.'

const BANNED_METHODS = new Set([
  'querySelector',
  'querySelectorAll',
  'closest',
  'matches',
  'getElementById',
  'getElementsByClassName',
  'getElementsByTagName',
  'getElementsByTagNameNS',
  'getElementsByName',
])

function methodName({ callee }) {
  if (callee.type !== 'MemberExpression') return null
  const { property, computed } = callee
  if (!computed) return property.name
  if (property.type === 'Literal') return property.value
  return property.type === 'TemplateLiteral' && !property.expressions.length
    ? property.quasis[0].value.cooked
    : null
}

export default {
  meta: {
    type: 'problem',
    schema: [],
    messages: { raw: MESSAGE },
  },
  create(context) {
    return {
      CallExpression(node) {
        if (BANNED_METHODS.has(methodName(node))) {
          context.report({ node, messageId: 'raw' })
        }
      },
    }
  },
}
