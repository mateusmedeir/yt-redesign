import { uniqueDomId } from '../../utils/dom-id'
import { createFieldError } from '../form/validation'

export function getInputValue(inputWrapper: Element) {
  const value = inputWrapper.querySelector('input')?.value ?? ''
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

  const inputId = uniqueDomId(name)

  const inputLabel = document.createElement('label')
  inputLabel.classList.add('ytr-input__label')
  inputLabel.htmlFor = inputId
  inputLabel.textContent = label
  inputWrapper.appendChild(inputLabel)

  const input = document.createElement('input')
  input.classList.add('ytr-input')
  input.id = inputId
  input.type = type
  input.name = name
  input.placeholder = placeholder
  input.value = defaultValue
  input.autocomplete = 'off'
  input.setAttribute('data-ytr-field-control', '')
  inputWrapper.appendChild(input)
  inputWrapper.appendChild(createFieldError(name))

  inputWrapper.addEventListener('reset', () => {
    input.value = defaultValue
  })

  return inputWrapper
}
