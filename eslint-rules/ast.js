export function staticPropertyName({ property, computed }) {
  if (!computed) return property.name
  if (property.type === 'Literal') return property.value
  return property.type === 'TemplateLiteral' && !property.expressions.length
    ? property.quasis[0].value.cooked
    : null
}

export function findVariable(scope, name) {
  for (let current = scope; current; current = current.upper) {
    const variable = current.set.get(name)
    if (variable) return variable
  }
  return undefined
}

export const unwrapTS = (node) =>
  node?.type.startsWith('TS') || node?.type === 'ChainExpression'
    ? unwrapTS(node.expression)
    : node

export const nameOf = (key) => key?.name ?? key?.value
