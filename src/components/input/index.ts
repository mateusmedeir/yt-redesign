import { createHtmlElement } from '../../utils/dom'
import { createDomId } from '../../utils/dom-id'
import { setHook } from '../../utils/hooks'
import { createFieldError, registerFieldReader } from '../form/field-errors'
import { FIELD_CONTROL_HOOK } from '../form/hooks'

export function createInput({
  label,
  name,
  placeholder = '',
  defaultValue = '',
}: {
  label: string
  name: string
  placeholder?: string
  defaultValue?: string
}): HTMLDivElement {
  const inputWrapper = createHtmlElement('div', 'ytr-input-wrapper')
  inputWrapper.setAttribute('data-name', name)

  const inputId = createDomId(name)

  const inputLabel = createHtmlElement('label', 'ytr-input__label')
  inputLabel.htmlFor = inputId
  inputLabel.textContent = label
  inputWrapper.appendChild(inputLabel)

  const input = createHtmlElement('input', 'ytr-input')
  input.id = inputId
  input.type = 'text'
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
