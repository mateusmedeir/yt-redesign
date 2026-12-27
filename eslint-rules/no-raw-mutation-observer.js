import path from 'node:path'

import { staticPropertyName } from './ast.js'

const GLOBAL_OBJECTS = new Set(['window', 'globalThis', 'self'])

const HELPERS = {
  observe:
    'src/utils/observe.ts (observeUntil, observeMutations)',
  wait: 'tests/wait.ts (afterMutations, flushMutations)',
}

function isMutationObserver(callee) {
  if (callee.type === 'Identifier') return callee.name === 'MutationObserver'
  return (
    callee.type === 'MemberExpression' &&
    callee.object.type === 'Identifier' &&
    GLOBAL_OBJECTS.has(callee.object.name) &&
    staticPropertyName(callee) === 'MutationObserver'
  )
}

export default {
  meta: {
    type: 'problem',
    schema: [
      {
        type: 'object',
        properties: {
          helper: { enum: Object.keys(HELPERS) },
          allow: {
            type: 'object',
            additionalProperties: {
              type: 'object',
              properties: {
                count: { type: 'integer', minimum: 1 },
                reason: { type: 'string', minLength: 1 },
              },
              required: ['count', 'reason'],
              additionalProperties: false,
            },
          },
        },
        required: ['helper'],
        additionalProperties: false,
      },
    ],
    messages: {
      raw: 'Do not create a MutationObserver here. Use {{helper}}.',
      overAllowance:
        'This file may create {{count}} MutationObserver(s) ({{reason}}). Use {{helper}} for any other.',
    },
  },
  create(context) {
    const { helper, allow = {} } = context.options[0]
    const file = path
      .relative(context.cwd, context.filename)
      .split(path.sep)
      .join('/')
    const allowance = Object.hasOwn(allow, file) ? allow[file] : undefined
    let created = 0

    return {
      NewExpression(node) {
        if (!isMutationObserver(node.callee)) return
        created += 1
        if (allowance && created <= allowance.count) return
        context.report({
          node,
          messageId: allowance ? 'overAllowance' : 'raw',
          data: {
            helper: HELPERS[helper],
            count: allowance?.count,
            reason: allowance?.reason,
          },
        })
      },
    }
  },
}
