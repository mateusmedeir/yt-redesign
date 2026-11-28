export function getInputValue(inputWrapper: Element) {
  // TODO(phase-2): throws when the wrapper has no input.
  const value = inputWrapper.querySelector('input')!.value
  const defaultValue = inputWrapper.getAttribute('data-default-value')

  return {
    value,
    defaultValue,
  }
}

export function createInput({
  label,
  name,
  type = 'text',
  placeholder = '',
  defaultValue = '',
}: {
  label: string
  name: string
  type?: string
  placeholder?: string
  defaultValue?: string
}): HTMLDivElement {
  const inputWrapper = document.createElement('div')
  inputWrapper.setAttribute('data-type', 'input')
  inputWrapper.setAttribute('data-name', name)
  inputWrapper.setAttribute('data-default-value', defaultValue)
  inputWrapper.classList.add('ytr-input-wrapper')

  const inputLabel = document.createElement('label')
  inputLabel.classList.add('ytr-input__label')
  inputLabel.setAttribute('for', name)
  inputLabel.textContent = label
  inputWrapper.appendChild(inputLabel)

  const input = document.createElement('input')
  input.classList.add('ytr-input')
  input.type = type
  input.name = name
  input.placeholder = placeholder
  input.value = defaultValue
  input.autocomplete = 'off'
  inputWrapper.appendChild(input)

  inputWrapper.addEventListener('reset', () => {
    input.value = defaultValue
  })

  return inputWrapper
}
