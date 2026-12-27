import { createHtmlElement, setTextContent } from '../../utils/dom'
import { createDomId } from '../../utils/dom-id'
import { queryHook } from '../../utils/hooks'
import { FIELD_CONTROL_HOOK } from './hooks'

export function createFieldError(name: string): HTMLParagraphElement {
  const error = createHtmlElement('p', 'ytr-field__error')
  error.id = createDomId(`${name}-error`)
  error.setAttribute('aria-live', 'polite')
  return error
}

export function setFieldError(
  field: Element,
  message: string | undefined,
): void {
  const error = field.querySelector<HTMLElement>('.ytr-field__error')
  const control = queryHook<HTMLElement>(FIELD_CONTROL_HOOK, field)
  if (!error || !control) return

  const described = new Set(
    (control.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean),
  )

  if (message) {
    described.add(error.id)
    control.setAttribute('aria-invalid', 'true')
  } else {
    described.delete(error.id)
    control.removeAttribute('aria-invalid')
  }

  if (described.size > 0) {
    control.setAttribute('aria-describedby', [...described].join(' '))
  } else {
    control.removeAttribute('aria-describedby')
  }
  setTextContent(error, message ?? '')
}

const fieldReaders = new WeakMap<Element, () => unknown>()

export function registerFieldReader(field: Element, read: () => unknown): void {
  fieldReaders.set(field, read)
}

export function readFieldValue(field: Element): unknown {
  const read = fieldReaders.get(field)
  if (read) return read()
  const control = field.querySelector<
    HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
  >(
    'input:not([type="checkbox"]):not([type="radio"]), textarea, select:not([multiple])',
  )
  return control?.value ?? ''
}
