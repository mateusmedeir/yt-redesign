import { uniqueDomId } from '../../utils/dom-id'
import type { ObjectSchema } from '../../utils/form-validation'
import { bindFormValidation } from './validation'

interface FormOptions {
  fields: HTMLElement[]
}

export interface ValidatedFormOptions<Output> extends FormOptions {
  schema: ObjectSchema<Output>
  onSubmit: (values: Output, event: SubmitEvent) => void
}

export interface PlainFormOptions extends FormOptions {
  onSubmit: (event: SubmitEvent) => void
}

export function createForm<Output>(
  options: ValidatedFormOptions<Output>,
): HTMLFormElement
export function createForm(options: PlainFormOptions): HTMLFormElement
export function createForm<Output>(
  options: ValidatedFormOptions<Output> | PlainFormOptions,
): HTMLFormElement {
  const form = document.createElement('form')
  form.classList.add('ytr-form')
  form.noValidate = true
  form.id = uniqueDomId('form')

  options.fields.forEach((field) => {
    field.classList.add('ytr-form__item')
    form.appendChild(field)
  })

  if ('schema' in options) {
    const validator = bindFormValidation(form, options.schema)
    form.addEventListener('submit', (event) => {
      event.preventDefault()
      const result = validator.validate()
      if (result.success) options.onSubmit(result.data, event as SubmitEvent)
    })
  } else {
    form.addEventListener('submit', (event) => {
      event.preventDefault()
      options.onSubmit(event as SubmitEvent)
    })
  }

  form.addEventListener('reset', () => {
    form
      .querySelectorAll('[data-ytr-reset]')
      .forEach((field) => field.dispatchEvent(new Event('reset')))
  })

  return form
}
