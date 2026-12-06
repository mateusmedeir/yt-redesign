import {
  type FieldErrors,
  type Schema,
  validateSchema,
} from '../../utils/form-validation'
import { setFieldError } from './field-errors'

export interface FormValidationOptions<Values, Context> {
  read: (form: HTMLFormElement) => { values: Values; context: Context }
  schema: Schema<Values, Context>
}

export interface FormValidator<Values, Context> {
  validate: () => { valid: boolean; values: Values; context: Context }
}

export const VALIDATION_FOCUS_EVENT = 'ytr-validation-focus'

export function bindFormValidation<Values, Context>(
  form: HTMLFormElement,
  { read, schema }: FormValidationOptions<Values, Context>,
): FormValidator<Values, Context> {
  const fieldNames = Object.keys(schema) as (keyof Values & string)[]
  const edited = new Set<string>()
  let submitted = false

  const fieldOf = (name: string) =>
    form.querySelector(`[data-name="${CSS.escape(name)}"]`)

  const nameOfFieldContaining = (target: EventTarget | null) => {
    const wrapper =
      target instanceof Element ? target.closest('[data-name]') : null
    const name = wrapper?.getAttribute('data-name')
    return name && fieldNames.includes(name as keyof Values & string)
      ? name
      : null
  }

  const render = (errors: FieldErrors<Values>) => {
    fieldNames.forEach((name) => {
      const showing = submitted || edited.has(name)
      const field = fieldOf(name)
      if (field) setFieldError(field, showing ? errors[name] : undefined)
    })
  }

  const check = () => {
    const { values, context } = read(form)
    return { ...validateSchema(schema, values, context), values, context }
  }

  const markEdited = (event: Event) => {
    const name = nameOfFieldContaining(event.target)
    if (name) edited.add(name)
    render(check().errors)
  }

  form.addEventListener('input', markEdited)
  form.addEventListener('reset', () => {
    submitted = false
    edited.clear()
    render({})
  })

  return {
    validate() {
      submitted = true
      const { valid, errors, values, context } = check()
      render(errors)
      if (!valid) {
        const firstInvalid = fieldNames.find((name) => errors[name])
        const field = firstInvalid && fieldOf(firstInvalid)
        const control = field?.querySelector<HTMLElement>(
          '[data-ytr-field-control]',
        )
        control?.dispatchEvent(new Event(VALIDATION_FOCUS_EVENT))
        control?.focus()
      }
      return { valid, values, context }
    },
  }
}
