import { uniqueDomId } from '../../utils/dom-id'
import {
  type FieldErrors,
  type Schema,
  validateSchema,
} from '../../utils/form-validation'

export interface FormValidator {
  validate: () => boolean
}

export interface FormValidationOptions<Values, Context> {
  read: (form: HTMLFormElement) => Values
  schema: Schema<Values, Context>
  context: (form: HTMLFormElement) => Context
}

export function createFieldError(name: string): HTMLParagraphElement {
  const error = document.createElement('p')
  error.classList.add('ytr-field__error')
  error.id = uniqueDomId(`${name}-error`)
  error.setAttribute('aria-live', 'polite')
  error.hidden = true
  return error
}

function setFieldError(field: Element, message: string | undefined): void {
  const error = field.querySelector<HTMLElement>('.ytr-field__error')
  const control = field.querySelector<HTMLElement>('[data-ytr-field-control]')
  if (!error || !control) return

  const described = new Set(
    (control.getAttribute('aria-describedby') ?? '').split(' ').filter(Boolean),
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
  error.textContent = message ?? ''
  error.hidden = !message
}

export function bindFormValidation<Values, Context>(
  form: HTMLFormElement,
  { read, schema, context }: FormValidationOptions<Values, Context>,
): FormValidator {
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

  const check = () => validateSchema(schema, read(form), context(form))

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
      const { valid, errors } = check()
      render(errors)
      if (!valid) {
        const firstInvalid = fieldNames.find((name) => errors[name])
        const field = firstInvalid && fieldOf(firstInvalid)
        field?.querySelector<HTMLElement>('[data-ytr-field-control]')?.focus()
      }
      return valid
    },
  }
}
