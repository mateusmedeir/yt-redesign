import type {
  FieldErrors,
  ObjectSchema,
  SafeParseResult,
} from '../../utils/form-validation'
import { readFieldValue, setFieldError } from './field-errors'

export interface FormValidator<Output> {
  validate: () => SafeParseResult<Output>
}

export const VALIDATION_FOCUS_EVENT = 'ytr-validation-focus'

export function bindFormValidation<Output>(
  form: HTMLFormElement,
  schema: ObjectSchema<Output>,
): FormValidator<Output> {
  const fieldNames = schema.fields
  const edited = new Set<string>()
  let submitted = false

  const fieldOf = (name: string) =>
    form.querySelector(`[data-name="${CSS.escape(name)}"]`)

  const readValues = () => {
    const raw: Record<string, unknown> = {}
    for (const name of fieldNames) {
      const field = fieldOf(name)
      raw[name] = field ? readFieldValue(field) : undefined
    }
    return raw
  }

  const nameOfFieldContaining = (target: EventTarget | null) => {
    const wrapper =
      target instanceof Element ? target.closest('[data-name]') : null
    const name = wrapper?.getAttribute('data-name')
    return name && fieldNames.includes(name as keyof Output & string)
      ? name
      : null
  }

  const render = (errors: FieldErrors<Output>) => {
    fieldNames.forEach((name) => {
      const showing = submitted || edited.has(name)
      const field = fieldOf(name)
      if (field) setFieldError(field, showing ? errors[name] : undefined)
    })
  }

  const check = () => schema.safeParse(readValues())

  const markEdited = (event: Event) => {
    const name = nameOfFieldContaining(event.target)
    if (name) edited.add(name)
    const result = check()
    render(result.success ? {} : result.errors)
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
      const result = check()
      render(result.success ? {} : result.errors)
      if (!result.success) {
        const firstInvalid = fieldNames.find((name) => result.errors[name])
        const field = firstInvalid && fieldOf(firstInvalid)
        const control = field?.querySelector<HTMLElement>(
          '[data-ytr-field-control]',
        )
        control?.dispatchEvent(new Event(VALIDATION_FOCUS_EVENT))
        control?.focus()
      }
      return result
    },
  }
}
