import { staticPropertyName } from './ast.js'

const MESSAGE =
  'Do not call raw DOM query methods here. Use q()/qAll()/matches() for YouTube, queryOwn()/findClosestOwn() for own nodes, or queryHook()/queryHookAll() for data-ytr-* hooks.'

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

const methodName = ({ callee }) =>
  callee.type === 'MemberExpression' ? staticPropertyName(callee) : null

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
