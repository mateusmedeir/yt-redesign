import { uniqueDomId } from '../../utils/dom-id'
import { bindFormValidation, type FormValidationOptions } from './validation'

interface FormOptions {
  fields: HTMLElement[]
}

export interface ValidatedFormOptions<Values, Context> extends FormOptions {
  validation: FormValidationOptions<Values, Context>
  onSubmit: (values: Values, context: Context, event: SubmitEvent) => void
}

export interface PlainFormOptions extends FormOptions {
  onSubmit: (event: SubmitEvent) => void
}

export function createForm<Values, Context>(
  options: ValidatedFormOptions<Values, Context>,
): HTMLFormElement
export function createForm(options: PlainFormOptions): HTMLFormElement
export function createForm<Values, Context>(
  options: ValidatedFormOptions<Values, Context> | PlainFormOptions,
): HTMLFormElement {
  const form = document.createElement('form')
  form.classList.add('ytr-form')
  form.noValidate = true
  form.id = uniqueDomId('form')

  options.fields.forEach((field) => {
    field.classList.add('ytr-form__item')
    form.appendChild(field)
  })

  if ('validation' in options) {
    const validator = bindFormValidation(form, options.validation)
    form.addEventListener('submit', (event) => {
      event.preventDefault()
      const { valid, values, context } = validator.validate()
      if (valid) options.onSubmit(values, context, event as SubmitEvent)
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
