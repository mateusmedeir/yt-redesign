import type * as v from 'valibot'

import { createHtmlElement } from '../../utils/dom'
import { createDomId } from '../../utils/dom-id'
import type { FormSchema } from '../../utils/form-validation'
import { queryHookAll } from '../../utils/hooks'
import { RESET_HOOK } from './hooks'
import { bindFormValidation } from './validation'

interface FormOptions<Schema extends FormSchema> {
  fields: HTMLElement[]
  schema: Schema
  onSubmit: (values: v.InferOutput<Schema>, event: SubmitEvent) => void
}

export function createForm<Schema extends FormSchema>({
  fields,
  schema,
  onSubmit,
}: FormOptions<Schema>): HTMLFormElement {
  const form = createHtmlElement('form', 'ytr-form')
  form.noValidate = true
  form.id = createDomId('form')

  fields.forEach((field) => {
    field.classList.add('ytr-form__item')
    form.appendChild(field)
  })

  const validator = bindFormValidation(form, schema)
  form.addEventListener('submit', (event) => {
    event.preventDefault()
    const result = validator.validate()
    if (result.success) onSubmit(result.data, event as SubmitEvent)
  })

  form.addEventListener('reset', () => {
    queryHookAll(RESET_HOOK, form).forEach((field) =>
      field.dispatchEvent(new Event('reset')),
    )
  })

  return form
}
