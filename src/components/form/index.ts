import type * as v from 'valibot'

import { createHtmlElement } from '../../utils/dom'
import { createDomId } from '../../utils/dom-id'
import type { FormSchema } from '../../utils/form-validation'
import { queryHookAll } from '../../utils/hooks'
import { RESET_HOOK } from './hooks'
import { bindFormValidation } from './validation'

interface FormOptions {
  fields: HTMLElement[]
}

export interface ValidatedFormOptions<Schema extends FormSchema>
  extends FormOptions {
  schema: Schema
  onSubmit: (values: v.InferOutput<Schema>, event: SubmitEvent) => void
}

export interface PlainFormOptions extends FormOptions {
  onSubmit: (event: SubmitEvent) => void
}

export function createForm<Schema extends FormSchema>(
  options: ValidatedFormOptions<Schema>,
): HTMLFormElement
export function createForm(options: PlainFormOptions): HTMLFormElement
export function createForm<Schema extends FormSchema>(
  options: ValidatedFormOptions<Schema> | PlainFormOptions,
): HTMLFormElement {
  const form = createHtmlElement('form', 'ytr-form')
  form.noValidate = true
  form.id = createDomId('form')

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
    queryHookAll(RESET_HOOK, form).forEach((field) =>
      field.dispatchEvent(new Event('reset')),
    )
  })

  return form
}
