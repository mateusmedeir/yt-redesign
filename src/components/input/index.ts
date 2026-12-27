import { createHtmlElement } from '../../utils/dom'
import { createDomId } from '../../utils/dom-id'
import { setHook } from '../../utils/hooks'
import { createFieldError, registerFieldReader } from '../form/field-errors'
import { FIELD_CONTROL_HOOK } from '../form/hooks'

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
  const inputWrapper = createHtmlElement('div', 'ytr-input-wrapper')
  inputWrapper.setAttribute('data-type', 'input')
  inputWrapper.setAttribute('data-name', name)
  inputWrapper.setAttribute('data-default-value', defaultValue)

  const inputId = createDomId(name)

  const inputLabel = createHtmlElement('label', 'ytr-input__label')
  inputLabel.htmlFor = inputId
  inputLabel.textContent = label
  inputWrapper.appendChild(inputLabel)

  const input = createHtmlElement('input', 'ytr-input')
  input.id = inputId
  input.type = type
  input.name = name
  input.placeholder = placeholder
  input.defaultValue = defaultValue
  input.autocomplete = 'off'
  setHook(input, FIELD_CONTROL_HOOK)
  inputWrapper.appendChild(input)
  inputWrapper.appendChild(createFieldError(name))
  registerFieldReader(inputWrapper, () => input.value)

  return inputWrapper
}
